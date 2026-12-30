import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ChoiceBox from "../../components/choice_box/ChoiceBox";
import style from "./PlayWindow.module.css";
import COLORS from "../../constants/colors";
import paths from "../../constants/paths";
import { recordGameSession } from "../../services/userProfile";
import { subscribeVersusRoom, startVersusRoom, updateVersusProgress, type VersusRoom } from "../../services/versus";
import { useGameSession } from "../../contexts/game-session-context";
import { useAuth } from "../../contexts/auth-context";
import { useQuizGame, ENDLESS_MAX_WRONG } from "../../features/quiz/useQuizGame";
import { generateQuestions } from "../../features/quiz/questions";
import type { QuizQuestion, RoundResult } from "../../types/game";

const boxColors = [COLORS.QUIZ_BLUE, COLORS.QUIZ_CYAN, COLORS.QUIZ_YELLOW, COLORS.QUIZ_RED];

interface PlayWindowProps {
    onTimeProgressChange?: (progress: number) => void;
}

function PlayWindow({ onTimeProgressChange }: PlayWindowProps) {
    const { session, setResult } = useGameSession();
    const { player } = useAuth();
    const navigate = useNavigate();

    const mode = session?.settings.mode ?? "classic";
    const isVersus = mode === "versus" && Boolean(session?.versusCode);
    const versusCode = session?.versusCode;

    const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
    const [genError, setGenError] = useState("");
    const [genKey, setGenKey] = useState(0);
    const [room, setRoom] = useState<VersusRoom | null>(null);
    const [copied, setCopied] = useState(false);
    const recordedRef = useRef(false);
    const generatingForRef = useRef("");
    const finishedAtRef = useRef<number | null>(null);

    // --- Versus room subscription ---
    useEffect(() => {
        if (!isVersus || !versusCode) return;
        return subscribeVersusRoom(versusCode, setRoom);
    }, [isVersus, versusCode]);

    // --- Question set generation (or load from versus room) ---
    useEffect(() => {
        if (!session) return;
        const key = `${session.startedAt}-${mode}-${versusCode ?? ""}-${genKey}`;
        if (isVersus) {
            if (room && questions === null && generatingForRef.current !== key) {
                generatingForRef.current = key;
                setQuestions(room.questions);
            }
            return;
        }
        if (generatingForRef.current === key) return;
        generatingForRef.current = key;

        let cancelled = false;
        setQuestions(null);
        setGenError("");
        generateQuestions({
            mode,
            animeNames: session.animeNames,
            difficulty: session.settings.difficulty,
            count: session.settings.questionCount,
            dailyDate: session.dailyDate,
        })
            .then((generated) => {
                if (!cancelled) setQuestions(generated);
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    setGenError(error instanceof Error ? error.message : "Couldn't load questions. Please try again.");
                }
            });
        return () => {
            cancelled = true;
        };
    }, [session, mode, isVersus, versusCode, room, questions, genKey]);

    const handleFinish = useCallback(
        async (rounds: RoundResult[]) => {
            if (recordedRef.current) return;
            recordedRef.current = true;

            const result = {
                score: rounds.filter((round) => round.correct).length,
                totalRounds: rounds.length,
                rounds,
                finishedAt: Date.now(),
                mode,
                versusCode: session?.versusCode,
            };
            setResult(result);

            if (player && isVersus && versusCode) {
                await updateVersusProgress(
                    versusCode,
                    player.id,
                    player.username,
                    result.score,
                    rounds.length,
                    true,
                    result.finishedAt,
                );
            }
            if (player) {
                try {
                    await Promise.race([
                        recordGameSession({
                            uid: player.id,
                            username: player.username,
                            email: player.email,
                            score: result.score,
                            totalRounds: rounds.length,
                            rounds,
                            difficulty: session?.settings.difficulty,
                            timestamp: result.finishedAt,
                        }),
                        new Promise((resolve) => setTimeout(resolve, 3000)),
                    ]);
                } catch {
                    // Best-effort save; result still shows.
                }
            }

            navigate(paths.playResults, { replace: true });
        },
        [isVersus, mode, navigate, player, session, setResult, versusCode],
    );

    const game = useQuizGame({
        questions: questions ?? [],
        timeLimitSeconds: session?.settings.timeLimit ?? 10,
        difficulty: session?.settings.difficulty ?? "medium",
        sound: session?.settings.sound ?? true,
        endless: mode === "endless",
        onFinish: handleFinish,
    });

    // Sync live progress to the versus room.
    useEffect(() => {
        if (!isVersus || !versusCode || !player || game.rounds.length === 0) return;
        if (game.status === "finished" && finishedAtRef.current === null) {
            finishedAtRef.current = Date.now();
        }
        void updateVersusProgress(
            versusCode,
            player.id,
            player.username,
            game.score,
            game.rounds.length,
            game.status === "finished",
            game.status === "finished" ? finishedAtRef.current : null,
        );
    }, [game.rounds, game.score, game.status, isVersus, player, versusCode]);

    // Keyboard answers 1–4.
    useEffect(() => {
        const handler = (event: KeyboardEvent) => {
            const num = Number(event.key);
            if (!Number.isInteger(num) || num < 1 || num > 4) return;
            const choice = game.current?.choices[num - 1];
            if (choice) game.choose(choice);
        };
        window.addEventListener("keydown", handler);
        return () => window.removeEventListener("keydown", handler);
    }, [game]);

    useEffect(() => {
        const progress = game.durationMs > 0
            ? Math.max(0, Math.min(100, (game.timeRemainingMs / game.durationMs) * 100))
            : 0;
        onTimeProgressChange?.(progress);
    }, [game.durationMs, game.timeRemainingMs, onTimeProgressChange]);

    if (!session) {
        return (
            <div className={style.playWindow}>
                <p>Please select at least one anime from the lobby to start the quiz.</p>
                <button className="btn btn-primary" onClick={() => navigate(paths.lobby)}>
                    Go to lobby
                </button>
            </div>
        );
    }

    // --- Versus waiting room ---
    if (isVersus) {
        if (!room) {
            return (
                <div className={style.playWindow}>
                    <div className={style.loadingOverlay}>
                        <div className={style.spinner} aria-hidden />
                        <div className={style.loadingText}>Loading match…</div>
                    </div>
                </div>
            );
        }
        if (room.status === "waiting") {
            const amHost = player?.id === room.hostUid;
            const copyCode = async () => {
                try {
                    await navigator.clipboard.writeText(room.code);
                    setCopied(true);
                } catch {
                    setCopied(false);
                }
            };
            return (
                <div className={style.playWindow}>
                    <div className={style.versusCard}>
                        <h1>Versus match</h1>
                        <p className={style.versusCodeLabel}>Room code</p>
                        <div className={style.versusCode}>{room.code}</div>
                        <p>
                            {amHost
                                ? room.guestName
                                    ? `${room.guestName} joined! Start the match when you're ready.`
                                    : "Share this code with a friend so they can join from the lobby."
                                : room.guestUid === player?.id
                                    ? "You've joined! Waiting for the host to start…"
                                    : "This room is still waiting for its second player."}
                        </p>
                        <div className={style.errorActions}>
                            <button className="btn btn-secondary" onClick={copyCode}>
                                {copied ? "Copied!" : "Copy code"}
                            </button>
                            {amHost && room.guestUid && (
                                <button className="btn btn-primary" onClick={() => void startVersusRoom(room.code)}>
                                    Start match
                                </button>
                            )}
                            <button className="btn btn-ghost" onClick={() => navigate(paths.lobby)}>
                                Leave
                            </button>
                        </div>
                    </div>
                </div>
            );
        }
    }

    if (genError) {
        return (
            <div className={style.playWindow}>
                <h1 id={style.scoreText}>Score: {game.score}</h1>
                <p>{genError}</p>
                <div className={style.errorActions}>
                    <button
                        className="btn btn-primary"
                        onClick={() => {
                            generatingForRef.current = "";
                            setGenKey((value) => value + 1);
                        }}
                    >
                        Try again
                    </button>
                    <button className="btn btn-secondary" onClick={() => navigate(paths.lobby)}>
                        Back to lobby
                    </button>
                </div>
            </div>
        );
    }

    const current = game.current;
    const totalLabel = mode === "endless" ? "Endless" : `${questions?.length ?? 0}`;
    const opponent = (() => {
        if (!isVersus || !room || !player) return null;
        const otherUid = room.hostUid === player.id ? room.guestUid : room.hostUid;
        return otherUid ? room.players[otherUid] : null;
    })();

    return (
        <div className={style.playWindow}>
            {questions === null && (
                <div className={style.loadingOverlay}>
                    <div className={style.spinner} aria-hidden />
                    <div className={style.loadingText}>Loading…</div>
                </div>
            )}
            <div className={style.top}>
                <h1 id={style.scoreText}>Score: {game.score}</h1>
                <p className={style.roundLabel}>
                    {mode === "endless"
                        ? `${game.wrongCount}/${ENDLESS_MAX_WRONG} mistakes`
                        : `Round ${Math.min(game.index + 1, questions?.length ?? 1)} of ${totalLabel}`}
                </p>
                {opponent && (
                    <p className={style.opponentChip}>
                        {opponent.username}: {opponent.score} pts ({opponent.answered} answered)
                        {opponent.finished ? " · finished" : ""}
                    </p>
                )}

                {current?.kind === "image" ? (
                    <div className={style.imagePrompt}>
                        <p className={style.imagePromptLabel}>Find this character</p>
                        <h2 className={style.imagePromptName}>{current.promptText}</h2>
                    </div>
                ) : current ? (
                    <>
                        {current.kind === "reverse" && (
                            <p className={style.imagePromptLabel}>Which anime is this character from?</p>
                        )}
                        <img src={current.imageUrl} className={style.animeImage} alt="Anime character" />
                    </>
                ) : null}
            </div>

            {current?.kind === "image" && current.choiceImages ? (
                <div className={style.imageChoices}>
                    {current.choiceImages.map((choice) => {
                        const isCorrect = choice.label === current.correctAnswer;
                        const stateClass = game.pressed
                            ? isCorrect
                                ? style.imageChoiceCorrect
                                : style.imageChoiceWrong
                            : "";
                        return (
                            <button
                                key={choice.label}
                                type="button"
                                className={`${style.imageChoice} ${stateClass}`}
                                onClick={() => game.choose(choice.label)}
                                disabled={game.pressed}
                            >
                                <img src={choice.imageUrl} alt="" />
                                {game.pressed && <span>{choice.label}</span>}
                            </button>
                        );
                    })}
                </div>
            ) : (
                <div className={style.choices}>
                    {current?.choices.map((character, i) => (
                        <ChoiceBox
                            key={`choice-${i}`}
                            text={character}
                            pressed={game.pressed}
                            isCorrect={character === current.correctAnswer}
                            onPress={() => game.choose(character)}
                            initialColor={boxColors[i]}
                        />
                    ))}
                </div>
            )}

            {game.pressed && current && (
                <div className={`${style.revealBar} ${game.lastCorrect ? style.revealCorrect : style.revealWrong}`}>
                    {game.lastCorrect ? "Correct!" : `Answer: ${current.correctAnswer}`} —{" "}
                    <strong>{current.characterName}</strong> from <strong>{current.animeTitle}</strong>
                </div>
            )}
        </div>
    );
}

export default PlayWindow;
