import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import styles from "./Leaderboard.module.css";
import { getLeaderboard, type LeaderboardEntry, type LeaderboardSort } from "../services/userProfile";
import { avatarThemeStyle } from "../lib/avatar";
import paths from "../constants/paths";

const SORT_OPTIONS: Array<{ value: LeaderboardSort; label: string }> = [
    { value: "accuracy", label: "Accuracy" },
    { value: "correct", label: "Most correct" },
    { value: "quizzes", label: "Most quizzes" },
];

export default function Leaderboard() {
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [sortBy, setSortBy] = useState<LeaderboardSort>("accuracy");

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        void getLeaderboard(25, sortBy).then((leaderboard) => {
            if (cancelled) return;
            setEntries(leaderboard);
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [sortBy]);

    const metricValue = (entry: LeaderboardEntry): string => {
        if (sortBy === "accuracy") return `${entry.averageScore.toFixed(1)}%`;
        if (sortBy === "correct") return `${entry.totalCorrectAnswers}`;
        return `${entry.totalQuizzesPlayed}`;
    };
    const metricLabel = SORT_OPTIONS.find((option) => option.value === sortBy)?.label ?? "Score";

    return (
        <div className={styles.page}>
            <section className={styles.card}>
                <h1 className={styles.title}>Leaderboard</h1>
                <p className={styles.subtitle}>Top players ranked by {metricLabel.toLowerCase()}</p>

                <div className={styles.sortRow} role="tablist" aria-label="Leaderboard sorting">
                    {SORT_OPTIONS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="tab"
                            aria-selected={sortBy === option.value}
                            className={`${styles.sortButton} ${sortBy === option.value ? styles.sortButtonActive : ""}`}
                            onClick={() => setSortBy(option.value)}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>

                {loading ? (
                    <p className={styles.empty}>Loading leaderboard...</p>
                ) : entries.length === 0 ? (
                    <p className={styles.empty}>No ranked players yet. Finish a game to appear here.</p>
                ) : (
                    <div className={styles.tableWrap}>
                        <div className={styles.headerRow}>
                            <span>Rank</span>
                            <span>Player</span>
                            <span>{metricLabel}</span>
                            <span>Games</span>
                            <span>Questions</span>
                        </div>

                        {entries.map((entry, index) => (
                            <div key={entry.uid} className={styles.row}>
                                <span className={styles.rank}>#{index + 1}</span>
                                <Link to={paths.profileUser(entry.uid)} className={styles.playerWithAvatar}>
                                    <div className={styles.avatar} style={avatarThemeStyle(entry.avatarTheme)}>
                                        {entry.username.charAt(0).toUpperCase()}
                                    </div>
                                    <span className={styles.player}>{entry.username}</span>
                                </Link>
                                <span className={styles.score}>{metricValue(entry)}</span>
                                <span>{entry.totalQuizzesPlayed}</span>
                                <span>{entry.totalQuestionsAttempted}</span>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
