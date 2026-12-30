import styles from "./StreakCalendar.module.css";
import { toDayKey } from "../../lib/stats";

type StreakCalendarProps = {
    currentStreak: number;
    bestStreak: number;
    dailyActivityCounts: Record<string, number>;
};

const DAY_MS = 86_400_000;
const WEEKS = 52;

export default function StreakCalendar({ currentStreak, bestStreak, dailyActivityCounts }: StreakCalendarProps) {
    // Columns are weeks, rows are weekdays (Sun–Sat) ending with the current week.
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const currentSunday = today.getTime() - today.getDay() * DAY_MS;
    const startSunday = currentSunday - (WEEKS - 1) * 7 * DAY_MS;

    const weeks = Array.from({ length: WEEKS }, (_, weekIndex) =>
        Array.from({ length: 7 }, (_, dayIndex) => {
            const date = new Date(startSunday + (weekIndex * 7 + dayIndex) * DAY_MS);
            return dailyActivityCounts[toDayKey(date.getTime())] ?? null;
        }),
    );

    const getActivityClass = (value: number | null): string => {
        if (value === null || value === undefined) return styles.empty;
        if (value <= 1) return styles.level0;
        if (value === 2) return styles.level1;
        if (value === 3) return styles.level2;
        return styles.level3;
    };

    const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    return (
        <div className={styles.calendarContainer}>
            <div className={styles.streakStats}>
                <div className={styles.streakStat}>
                    <span className={styles.streakLabel}>Current Streak</span>
                    <span className={styles.streakValue}>{currentStreak} days</span>
                </div>
                <div className={styles.divider} />
                <div className={styles.streakStat}>
                    <span className={styles.streakLabel}>Best Streak</span>
                    <span className={styles.streakValue}>{bestStreak} days</span>
                </div>
            </div>

            <div className={styles.calendarWrapper}>
                <div className={styles.dayLabelsColumn}>
                    {dayLabels.map((day) => (
                        <div key={day} className={styles.dayLabel}>
                            {day}
                        </div>
                    ))}
                </div>

                <div className={styles.calendar}>
                    {weeks.map((week, weekIdx) => (
                        <div key={weekIdx} className={styles.week}>
                            {week.map((value, dayIdx) => (
                                <div
                                    key={`${weekIdx}-${dayIdx}`}
                                    className={`${styles.day} ${getActivityClass(value)}`}
                                    title={value === null ? "No activity" : `${value} quiz${value === 1 ? "" : "zes"}`}
                                />
                            ))}
                        </div>
                    ))}
                </div>
            </div>

            <div className={styles.legend}>
                <span className={styles.legendLabel}>Less</span>
                <div className={`${styles.legendSquare} ${styles.empty}`} />
                <div className={`${styles.legendSquare} ${styles.level0}`} />
                <div className={`${styles.legendSquare} ${styles.level1}`} />
                <div className={`${styles.legendSquare} ${styles.level2}`} />
                <div className={`${styles.legendSquare} ${styles.level3}`} />
                <span className={styles.legendLabel}>More</span>
            </div>
        </div>
    );
}
