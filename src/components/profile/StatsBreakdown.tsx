import styles from "./StatsBreakdown.module.css";
import { accuracyByDifficulty, bestAnimeByAccuracy, lastNDaysActivity } from "../../lib/stats";
import type { UserProfileView } from "../../services/userProfile";

const DIFFICULTY_LABELS: Record<string, string> = {
    easy: "Easy",
    medium: "Normal",
    hard: "Hard",
    unknown: "Older games",
};

export default function StatsBreakdown({ profile }: { profile: UserProfileView }) {
    const byDifficulty = accuracyByDifficulty(profile.recentGames);
    const best = bestAnimeByAccuracy(profile.recentGames);
    const week = lastNDaysActivity(profile.dailyActivityCounts, 7);
    const maxWeek = Math.max(1, ...week.map((day) => day.count));

    return (
        <section className={styles.section}>
            <h2 className={styles.title}>Stats Breakdown</h2>

            <div className={styles.columns}>
                <div>
                    <h3 className={styles.subTitle}>Accuracy by difficulty</h3>
                    {byDifficulty.length === 0 ? (
                        <p className={styles.empty}>Finish a quiz to see your breakdown.</p>
                    ) : (
                        byDifficulty.map((row) => (
                            <div key={row.difficulty} className={styles.barRow}>
                                <span className={styles.barLabel}>{DIFFICULTY_LABELS[row.difficulty] ?? row.difficulty}</span>
                                <div className={styles.barTrack}>
                                    <div className={styles.barFill} style={{ width: `${Math.round(row.accuracy)}%` }} />
                                </div>
                                <span className={styles.barValue}>
                                    {Math.round(row.accuracy)}% ({row.correct}/{row.total})
                                </span>
                            </div>
                        ))
                    )}
                </div>

                <div>
                    <h3 className={styles.subTitle}>This week</h3>
                    <div className={styles.weekChart}>
                        {week.map((day) => (
                            <div key={day.dayKey} className={styles.weekDay}>
                                <span className={styles.weekCount}>{day.count > 0 ? day.count : ""}</span>
                                <div className={styles.weekBar} style={{ height: `${Math.max(4, (day.count / maxWeek) * 56)}px` }} />
                                <span className={styles.weekLabel}>{day.label}</span>
                            </div>
                        ))}
                    </div>
                    {best && (
                        <p className={styles.bestLine}>
                            Best anime: <strong>{best.animeTitle}</strong> — {Math.round(best.accuracy)}% over {best.total} questions
                        </p>
                    )}
                </div>
            </div>
        </section>
    );
}
