import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import style from "./Results.module.css";
import paths from "../../constants/paths";
import { useGameSession } from "../../contexts/game-session-context";
import { useAuth } from "../../contexts/auth-context";
import { getVersusRoom, type VersusRoom } from "../../services/versus";
import type { GameMode } from "../../types/game";

const MODE_LABELS: Record<GameMode, string> = {
    classic: "Classic",
    reverse: "Reverse",
    image: "Who's Who?",
    daily: "Daily Quiz",
    endless: "Endless",
    versus: "Versus",
};

export default function PlayResults() {
    const { result } = useGameSession();
    const { player } = useAuth();
    const navigate = useNavigate();
    const [copied, setCopied] = useState(false);
    const [room, setRoom] = useState<VersusRoom | null>(null);

    useEffect(() => {
        if (!result?.versusCode) return;
        let cancelled = false;
        void getVersusRoom(result.versusCode).then((loaded) => {
            if (!cancelled) setRoom(loaded);
        });
        return () => {
            cancelled = true;
        };
    }, [result?.versusCode]);

    if (!result) {
        return (
            <div className={style.resultsPage}>
                <h1>No results yet</h1>
                <p>Finish a quiz to see your score here.</p>
                <div className={style.actions}>
                    <button className="btn btn-primary" onClick={() => navigate(paths.lobby)}>
                        Go to lobby
                    </button>
                </div>
            </div>
        );
    }

    const accuracy = result.totalRounds > 0 ? Math.round((result.score / result.totalRounds) * 100) : 0;
    const modeLabel = result.mode ? MODE_LABELS[result.mode] : "Quiz";
    const shareText = `I scored ${result.score}/${result.totalRounds} (${accuracy}%) on AniQuiz ${modeLabel}!`;

    const shareResult = async () => {
        if (navigator.share) {
            try {
                await navigator.share({ title: "AniQuiz", text: shareText });
                return;
            } catch {
                // fall through to clipboard
            }
        }
        try {
            await navigator.clipboard.writeText(shareText);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        } catch {
            // clipboard unavailable
        }
    };

    const versusOutcome = (() => {
        if (!room || !player) return null;
        const me = room.players[player.id];
        const otherUid = room.hostUid === player.id ? room.guestUid : room.hostUid;
        const opponent = otherUid ? room.players[otherUid] : null;
        if (!me || !opponent) return null;
        if (me.finished && opponent.finished) {
            if (me.score > opponent.score) return `You beat ${opponent.username} ${me.score}–${opponent.score}!`;
            if (me.score < opponent.score) return `${opponent.username} wins ${opponent.score}–${me.score}. Rematch?`;
            return `It's a tie with ${opponent.username} at ${me.score} points!`;
        }
        return `${opponent.username} is on ${opponent.score} pts (${opponent.answered} answered)${opponent.finished ? " and finished" : ""}.`;
    })();

    return (
        <div className={style.resultsPage}>
            <h1>Quiz Finished</h1>
            <p className={style.modeLabel}>{modeLabel}</p>
            <div className={style.scoreBox}>
                <div>Score</div>
                <div className={style.scoreNumber}>{result.score}</div>
                <div>
                    {result.score} / {result.totalRounds} correct ({accuracy}%)
                </div>
            </div>

            {versusOutcome && <p className={style.versusOutcome}>{versusOutcome}</p>}

            {result.rounds.length > 0 && (
                <ul className={style.roundList}>
                    {result.rounds.map((round, index) => (
                        <li key={index} className={round.correct ? style.roundCorrect : style.roundWrong}>
                            <span>
                                {index + 1}. {round.animeTitle}
                                {round.characterName ? ` — ${round.characterName}` : ""}
                            </span>
                            <span>{round.correct ? "Correct" : "Wrong"}</span>
                        </li>
                    ))}
                </ul>
            )}

            <div className={style.actions}>
                <button className="btn btn-primary" onClick={() => navigate(paths.lobby)}>
                    Play again
                </button>
                <button className="btn btn-secondary" onClick={() => void shareResult()}>
                    {copied ? "Copied!" : "Share result"}
                </button>
                {player && (
                    <button className="btn btn-ghost" onClick={() => navigate(paths.profile)}>
                        View profile
                    </button>
                )}
            </div>
        </div>
    );
}
