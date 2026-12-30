import type { UserProfileGame } from "../services/userProfile";

export function toDayKey(timestamp: number): string {
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

/** Convert a YYYY-MM-DD key to a DST-proof absolute day number. */
export function dayKeyToDayNumber(dayKey: string): number {
    const [year, month, day] = dayKey.split("-").map(Number);
    return Math.floor(Date.UTC(year || 1970, (month || 1) - 1, day || 1) / 86_400_000);
}

export function calculateStreaks(
    activityDays: string[],
    now: Date = new Date(),
): { currentStreak: number; bestStreak: number } {
    const days = [...new Set(activityDays)].sort();
    if (days.length === 0) return { currentStreak: 0, bestStreak: 0 };

    const dayNumbers = days.map(dayKeyToDayNumber);

    let bestStreak = 1;
    let runLength = 1;
    for (let i = 1; i < dayNumbers.length; i += 1) {
        if (dayNumbers[i] - dayNumbers[i - 1] === 1) {
            runLength += 1;
        } else {
            bestStreak = Math.max(bestStreak, runLength);
            runLength = 1;
        }
    }
    bestStreak = Math.max(bestStreak, runLength);

    // The current streak only counts if the user played today or yesterday.
    const todayNumber = dayKeyToDayNumber(toDayKey(now.getTime()));
    const lastDay = dayNumbers[dayNumbers.length - 1];
    let currentStreak = 0;
    if (lastDay >= todayNumber - 1) {
        currentStreak = 1;
        for (let i = dayNumbers.length - 1; i > 0; i -= 1) {
            if (dayNumbers[i] - dayNumbers[i - 1] === 1) currentStreak += 1;
            else break;
        }
    }

    return { currentStreak, bestStreak };
}

export function buildFavoriteAnime(recentGames: UserProfileGame[]): string[] {
    const frequency = new Map<string, number>();
    const firstSeenOrder = new Map<string, number>();
    let order = 0;

    const count = (title: string | undefined) => {
        if (!title || title === "Mixed" || title === "Session") return;
        frequency.set(title, (frequency.get(title) ?? 0) + 1);
        if (!firstSeenOrder.has(title)) firstSeenOrder.set(title, order++);
    };

    for (const game of recentGames) {
        if (Array.isArray(game.rounds) && game.rounds.length > 0) {
            game.rounds.forEach((round) => count(round.animeTitle));
        } else {
            count(game.animeTitle);
        }
    }

    return [...frequency.entries()]
        .sort((a, b) => {
            if (b[1] !== a[1]) return b[1] - a[1];
            return (firstSeenOrder.get(a[0]) ?? 0) - (firstSeenOrder.get(b[0]) ?? 0);
        })
        .map(([title]) => title)
        .slice(0, 10);
}

export function computeAverageScore(totalCorrectAnswers: number, totalQuestionsAttempted: number): number {
    if (totalQuestionsAttempted <= 0) return 0;
    return (totalCorrectAnswers / totalQuestionsAttempted) * 100;
}

export interface DifficultyAccuracy {
    difficulty: string;
    correct: number;
    total: number;
    accuracy: number;
}

/** Accuracy per difficulty from stored session rounds (new games only record it). */
export function accuracyByDifficulty(recentGames: UserProfileGame[]): DifficultyAccuracy[] {
    const byDifficulty = new Map<string, { correct: number; total: number }>();
    for (const game of recentGames) {
        for (const round of game.rounds ?? []) {
            const key = round.difficulty ?? "unknown";
            const entry = byDifficulty.get(key) ?? { correct: 0, total: 0 };
            entry.total += 1;
            if (round.score > 0) entry.correct += 1;
            byDifficulty.set(key, entry);
        }
    }
    const order = ["easy", "medium", "hard", "unknown"];
    return [...byDifficulty.entries()]
        .map(([difficulty, { correct, total }]) => ({
            difficulty,
            correct,
            total,
            accuracy: total > 0 ? (correct / total) * 100 : 0,
        }))
        .sort((a, b) => order.indexOf(a.difficulty) - order.indexOf(b.difficulty));
}

export interface AnimeAccuracy {
    animeTitle: string;
    correct: number;
    total: number;
    accuracy: number;
}

/** Best anime by accuracy (min 3 attempts), or null. Uses per-round history. */
export function bestAnimeByAccuracy(recentGames: UserProfileGame[]): AnimeAccuracy | null {
    const byAnime = new Map<string, { correct: number; total: number }>();
    for (const game of recentGames) {
        for (const round of game.rounds ?? []) {
            if (!round.animeTitle || round.animeTitle === "Mixed") continue;
            const entry = byAnime.get(round.animeTitle) ?? { correct: 0, total: 0 };
            entry.total += 1;
            if (round.score > 0) entry.correct += 1;
            byAnime.set(round.animeTitle, entry);
        }
    }
    let best: AnimeAccuracy | null = null;
    for (const [animeTitle, { correct, total }] of byAnime) {
        if (total < 3) continue;
        const candidate: AnimeAccuracy = {
            animeTitle,
            correct,
            total,
            accuracy: (correct / total) * 100,
        };
        if (!best || candidate.accuracy > best.accuracy || (candidate.accuracy === best.accuracy && candidate.total > best.total)) {
            best = candidate;
        }
    }
    return best;
}

export interface DayActivity {
    dayKey: string;
    label: string;
    count: number;
}

/** Last N days of activity counts (oldest → newest), zero-filled. */
export function lastNDaysActivity(
    dailyActivityCounts: Record<string, number>,
    days = 7,
    now: Date = new Date(),
): DayActivity[] {
    const result: DayActivity[] = [];
    const base = new Date(now);
    base.setHours(0, 0, 0, 0);
    for (let i = days - 1; i >= 0; i -= 1) {
        const date = new Date(base.getTime() - i * 86_400_000);
        const dayKey = toDayKey(date.getTime());
        result.push({
            dayKey,
            label: date.toLocaleDateString(undefined, { weekday: "short" }),
            count: dailyActivityCounts[dayKey] ?? 0,
        });
    }
    return result;
}
