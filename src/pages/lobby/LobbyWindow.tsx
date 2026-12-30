import style from "./LobbyWindow.module.css";
import SearchDropdown from "../../components/search_dropdown/SearchDropdown";
import type AnimeResultProps from "../../props/AnimeResultProps";
import AnimeResult from "../../components/anime_result/AnimeResult";
import fetchAnime from "../../api/AnimeFetcher";
import limits from "../../constants/limits";
import delay from "../../constants/delay";
import Container from "../../components/container/Container";
import AnimeCard from "../../components/anime_card/AnimeCard";
import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import paths from "../../constants/paths";
import { useGameSession } from "../../contexts/game-session-context";
import { useAuth } from "../../contexts/auth-context";
import { getUserProfile } from "../../services/userProfile";
import { createVersusRoom, joinVersusRoom } from "../../services/versus";
import { generateQuestions } from "../../features/quiz/questions";
import { toDayKey } from "../../lib/stats";
import type { Difficulty, GameMode, GameSettings } from "../../types/game";

const difficultyOptions: Array<{ label: string; value: Difficulty }> = [
    { label: "Easy", value: "easy" },
    { label: "Normal", value: "medium" },
    { label: "Hard", value: "hard" },
];
const timeLimitOptions = [5, 10, 15, 20] as const;
const questionCountOptions = [5, 10, 15, 20] as const;

const MODE_OPTIONS: Array<{ value: GameMode; label: string; description: string }> = [
    { value: "classic", label: "Classic", description: "See a character, guess their name." },
    { value: "reverse", label: "Reverse", description: "See a character, guess which anime they're from." },
    { value: "image", label: "Who's Who?", description: "We name a character — click their picture." },
    { value: "daily", label: "Daily Quiz", description: "Today's fixed set for everyone. Keep the streak alive!" },
    { value: "endless", label: "Endless", description: "No finish line — 3 mistakes and you're done." },
    { value: "versus", label: "Versus", description: "Duel a friend with the same questions, live scores." },
];

function LobbyWindow() {
    const navigate = useNavigate();
    const { setSession, setResult } = useGameSession();
    const { player } = useAuth();
    const [value, setValue] = useState("");
    const [loading, setLoading] = useState(false);
    const [animeResults, setAnimeResults] = useState<AnimeResultProps[]>([]);
    const [animeInput, setAnimeInput] = useState<AnimeResultProps[]>([]);
    const [difficulty, setDifficulty] = useState<Difficulty>("medium");
    const [timeLimit, setTimeLimit] = useState<number>(10);
    const [questionCount, setQuestionCount] = useState<number>(10);
    const [mode, setMode] = useState<GameMode>("classic");
    const [soundOn, setSoundOn] = useState(() => localStorage.getItem("aniquiz-sound") !== "off");
    const [versusCode, setVersusCode] = useState("");
    const [versusBusy, setVersusBusy] = useState(false);
    const [lobbyMessage, setLobbyMessage] = useState("");
    const requestIdRef = useRef(0);

    useEffect(() => {
        localStorage.setItem("aniquiz-sound", soundOn ? "on" : "off");
    }, [soundOn]);

    const animeNames = animeInput.map((anime) => anime.animeName);

    const startSession = (names: string[], settings: GameSettings, extra?: { versusCode?: string; dailyDate?: string }) => {
        setResult(null);
        setSession({
            animeNames: names,
            settings,
            startedAt: Date.now(),
            versusCode: extra?.versusCode,
            dailyDate: extra?.dailyDate,
        });
        navigate(paths.play);
    };

    const play = async () => {
        setLobbyMessage("");
        const settings: GameSettings = { difficulty, timeLimit, questionCount, mode, sound: soundOn };

        if (mode === "daily") {
            startSession([], { ...settings, difficulty: "medium", timeLimit: 10, questionCount: 10 }, { dailyDate: toDayKey(Date.now()) });
            return;
        }

        if (mode === "versus") {
            if (!player) {
                setLobbyMessage("Log in to play Versus so your score can sync with your opponent.");
                return;
            }
            if (animeInput.length === 0) return;
            setVersusBusy(true);
            try {
                const questions = await generateQuestions({
                    mode: "classic",
                    animeNames,
                    difficulty,
                    count: questionCount,
                });
                const code = await createVersusRoom({
                    hostUid: player.id,
                    hostName: player.username,
                    animeNames,
                    settings,
                    questions,
                });
                if (!code) {
                    setLobbyMessage("Couldn't create a room — check that Firebase is configured.");
                    return;
                }
                startSession(animeNames, settings, { versusCode: code });
            } catch (error) {
                setLobbyMessage(error instanceof Error ? error.message : "Couldn't create the versus room.");
            } finally {
                setVersusBusy(false);
            }
            return;
        }

        if (animeInput.length === 0) return;
        startSession(animeNames, settings);
    };

    const joinVersus = async () => {
        setLobbyMessage("");
        if (!player) {
            setLobbyMessage("Log in to join a versus room.");
            return;
        }
        if (versusCode.trim().length < 4) {
            setLobbyMessage("Enter the 6-character room code.");
            return;
        }
        setVersusBusy(true);
        try {
            const result = await joinVersusRoom(versusCode, player.id, player.username);
            if (!result.ok || !result.room) {
                setLobbyMessage(result.message);
                return;
            }
            startSession(result.room.animeNames, result.room.settings, { versusCode: result.room.code });
        } finally {
            setVersusBusy(false);
        }
    };

    const playFavorites = async () => {
        setLobbyMessage("");
        if (!player) {
            setLobbyMessage("Log in to play with your favourite anime.");
            return;
        }
        const profile = await getUserProfile(player.id);
        const favorites = profile?.favoriteAnime ?? [];
        if (favorites.length === 0) {
            setLobbyMessage("No favourites yet — finish some quizzes first!");
            return;
        }
        startSession(favorites, { difficulty, timeLimit, questionCount, mode: "classic", sound: soundOn });
    };

    const surpriseMe = async () => {
        setLobbyMessage("");
        const popular = await fetchAnime("", 15);
        if (popular.length === 0) {
            setLobbyMessage("Couldn't load anime right now — try again in a moment.");
            return;
        }
        const shuffled = [...popular].sort(() => Math.random() - 0.5);
        const titles = shuffled.slice(0, 3).map((anime) => anime.animeName);
        startSession(titles, { difficulty, timeLimit, questionCount, mode: "classic", sound: soundOn });
    };

    const clearSelection = () => setAnimeInput([]);
    const selectAnime = (anime: AnimeResultProps) => {
        setAnimeInput((prev) => (prev.find((a) => a.animeId === anime.animeId) ? prev : [...prev, anime]));
    };
    const removeAnime = (animeId: number) => {
        setAnimeInput((prev) => prev.filter((anime) => anime.animeId !== animeId));
    };

    const getAnimeResults = async (query: string) => {
        const requestId = ++requestIdRef.current;
        setLoading(true);
        const result = await fetchAnime(query, limits.resultLimit);
        if (requestId !== requestIdRef.current) return;
        setAnimeResults(result);
        setLoading(false);
    };

    const animeResultItems = useMemo(() => {
        return animeResults.map((anime) => (
            <AnimeResult
                key={anime.animeId}
                animeName={anime.animeName}
                imagePath={anime.imagePath}
                genres={anime.genres}
                onSelect={() => selectAnime(anime)}
            />
        ));
    }, [animeResults]);

    useEffect(() => {
        const query = value.trim();
        const timeoutId = setTimeout(() => {
            void getAnimeResults(query);
        }, delay.queryDelay);
        return () => clearTimeout(timeoutId);
    }, [value]);

    const isDaily = mode === "daily";
    const isEndless = mode === "endless";
    const startDisabled = versusBusy || (mode !== "daily" && animeInput.length === 0);
    const startLabel = versusBusy
        ? "Setting up…"
        : mode === "daily"
            ? "Play Today's Quiz"
            : mode === "versus"
                ? "Create Versus Room"
                : mode === "endless"
                    ? "Start Endless"
                    : "Start Quiz";

    return (
        <div className={style.lobbyWindow}>
            <div className={style.hero}>
                <h1 className={style.header}>Play Lobby</h1>
            </div>

            <section className={style.panel}>
                <div className={style.panelHeader}>
                    <h2 className={style.sectionTitle}>Game Mode</h2>
                </div>
                <div className={style.modeGrid}>
                    {MODE_OPTIONS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            className={`${style.modeButton} ${mode === option.value ? style.modeButtonActive : ""}`}
                            onClick={() => {
                                setMode(option.value);
                                setLobbyMessage("");
                            }}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
                <p className={style.modeDescription}>
                    {MODE_OPTIONS.find((option) => option.value === mode)?.description}
                </p>
                <div className={style.quickActions}>
                    <button type="button" className="btn btn-secondary" onClick={() => void playFavorites()}>
                        Play my favourites
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => void surpriseMe()}>
                        Surprise me
                    </button>
                </div>
            </section>

            <div className={style.panelGrid}>
                <div className={style.leftColumn}>
                    <section className={style.panel}>
                        <div className={style.panelHeader}>
                            <h2 className={style.sectionTitle}>Search Anime</h2>
                            <span className={style.metaText}>{loading ? "Loading..." : `${animeResults.length} results`}</span>
                        </div>

                        <div className={style.searchDiv}>
                            <SearchDropdown
                                loading={loading}
                                placeholder="Search anime"
                                value={value}
                                setValue={setValue}
                                items={animeResultItems}
                                emptyText={value.trim() ? "No anime found for this search." : "Start typing to search anime."}
                            />
                        </div>
                    </section>

                    <section className={style.panel}>
                        <div className={style.panelHeader}>
                            <h2 className={style.sectionTitle}>Selected Anime</h2>
                            <button
                                className={style.secondaryButton}
                                onClick={clearSelection}
                                disabled={animeInput.length === 0}
                            >
                                Clear
                            </button>
                        </div>

                        {animeInput.length === 0 && (
                            <div className={style.emptyState}>
                                <p>{isDaily ? "Daily quiz picks today's anime for you." : "No anime selected yet."}</p>
                                <span>Your selected anime will appear here.</span>
                            </div>
                        )}

                        <Container>
                            {animeInput.map((anime) => (
                                <AnimeCard
                                    key={anime.animeId}
                                    animeName={anime.animeName}
                                    animeImage={anime.imagePath}
                                    animeUrl={anime.animeUrl}
                                    onDelete={() => removeAnime(anime.animeId)}
                                />
                            ))}
                        </Container>
                    </section>

                    {mode === "versus" && (
                        <section className={style.panel}>
                            <div className={style.panelHeader}>
                                <h2 className={style.sectionTitle}>Join a Room</h2>
                            </div>
                            {player ? (
                                <div className={style.versusJoinRow}>
                                    <input
                                        value={versusCode}
                                        onChange={(event) => setVersusCode(event.target.value.toUpperCase())}
                                        placeholder="Room code (e.g. AB3K9P)"
                                        maxLength={6}
                                        autoComplete="off"
                                    />
                                    <button
                                        type="button"
                                        className="btn btn-secondary"
                                        onClick={() => void joinVersus()}
                                        disabled={versusBusy}
                                    >
                                        Join
                                    </button>
                                </div>
                            ) : (
                                <p className={style.helperText}>
                                    <Link to={paths.login}>Log in</Link> to create or join versus rooms.
                                </p>
                            )}
                        </section>
                    )}
                </div>

                <section className={style.panel + " " + style.settingsPanel}>
                    <div className={style.panelHeader}>
                        <h2 className={style.sectionTitle}>Settings</h2>
                    </div>

                    <div className={style.settingsGrid}>
                        <label className={style.settingField}>
                            <span>Difficulty</span>
                            <select
                                value={isDaily ? "medium" : difficulty}
                                disabled={isDaily}
                                onChange={(event) => setDifficulty(event.target.value as Difficulty)}
                            >
                                {difficultyOptions.map((option) => (
                                    <option key={option.value} value={option.value}>{option.label}</option>
                                ))}
                            </select>
                        </label>

                        <label className={style.settingField}>
                            <span>Time Limit</span>
                            <select
                                value={isDaily ? 10 : timeLimit}
                                disabled={isDaily}
                                onChange={(event) => setTimeLimit(Number(event.target.value))}
                            >
                                {timeLimitOptions.map((option) => (
                                    <option key={option} value={option}>{option}s</option>
                                ))}
                            </select>
                        </label>

                        <label className={style.settingField}>
                            <span>Questions</span>
                            <select
                                value={isDaily ? 10 : questionCount}
                                disabled={isDaily || isEndless}
                                onChange={(event) => setQuestionCount(Number(event.target.value))}
                            >
                                {questionCountOptions.map((option) => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </select>
                            {isEndless && <small>Endless — no set count, 3 mistakes ends it.</small>}
                        </label>

                        <label className={style.checkboxField}>
                            <input
                                type="checkbox"
                                checked={soundOn}
                                onChange={(event) => setSoundOn(event.target.checked)}
                            />
                            <span>Sound effects</span>
                        </label>
                    </div>

                    <div className={style.settingSummary}>
                        <p>{difficultyOptions.find((option) => option.value === (isDaily ? "medium" : difficulty))?.label} difficulty</p>
                        <p>{isDaily ? 10 : timeLimit}s per round</p>
                        <p>{isDaily ? "10" : isEndless ? "∞" : questionCount} questions</p>
                    </div>
                </section>
            </div>

            {lobbyMessage && <p className={style.lobbyMessage}>{lobbyMessage}</p>}

            <div className={style.bottomActions}>
                <button className={style.playButton} onClick={() => void play()} disabled={startDisabled}>
                    {startLabel}
                </button>
            </div>
        </div>
    );
}

export default LobbyWindow;
