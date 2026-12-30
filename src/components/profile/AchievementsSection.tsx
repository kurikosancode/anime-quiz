import styles from "./AchievementsSection.module.css";
import { computeAchievements } from "../../lib/achievements";
import type { UserProfileView } from "../../services/userProfile";

export default function AchievementsSection({ profile }: { profile: UserProfileView }) {
    const achievements = computeAchievements(profile, profile.recentGames);
    const unlockedCount = achievements.filter((a) => a.unlocked).length;

    return (
        <section className={styles.section}>
            <h2 className={styles.title}>
                Achievements <span className={styles.count}>{unlockedCount}/{achievements.length}</span>
            </h2>
            <div className={styles.grid}>
                {achievements.map((achievement) => (
                    <div
                        key={achievement.id}
                        className={`${styles.card} ${achievement.unlocked ? styles.unlocked : styles.locked}`}
                        title={achievement.description}
                    >
                        <span className={styles.badgeIcon} aria-hidden>
                            {achievement.unlocked ? "★" : "☆"}
                        </span>
                        <span className={styles.label}>{achievement.label}</span>
                        <span className={styles.description}>{achievement.description}</span>
                    </div>
                ))}
            </div>
        </section>
    );
}
