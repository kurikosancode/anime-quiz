import { describe, expect, it } from "vitest";
import { computeAchievements } from "../src/lib/achievements";
import { accuracyByDifficulty, bestAnimeByAccuracy, lastNDaysActivity, toDayKey } from "../src/lib/stats";
import { seededRng, shuffleArray } from "../src/utils/random";
import type { UserProfileGame } from "../src/services/userProfile";

const baseProfile = {
    totalQuizzesPlayed: 0,
    totalQuestionsAttempted: 0,
    totalCorrectAnswers: 0,
    currentStreak: 0,
    bestStreak: 0,
    favoriteAnime: [] as string[],
};

describe("seededRng", () => {
    it("is deterministic for the same seed", () => {
        const a = seededRng("aniquiz-daily-2026-01-01");
        const b = seededRng("aniquiz-daily-2026-01-01");
        const seqA = Array.from({ length: 5 }, () => a());
        const seqB = Array.from({ length: 5 }, () => b());
        expect(seqA).toEqual(seqB);
    });

    it("differs between seeds", () => {
        expect(seededRng("seed-a")()).not.toBe(seededRng("seed-b")());
    });

    it("shuffles deterministically with a seed", () => {
        const input = [1, 2, 3, 4, 5, 6, 7, 8];
        const first = shuffleArray(input, seededRng("daily"));
        const second = shuffleArray(input, seededRng("daily"));
        expect(first).toEqual(second);
        expect([...first].sort((x, y) => x - y)).toEqual(input);
    });
});

describe("computeAchievements", () => {
    it("locks everything for a new player", () => {
        const all = computeAchievements(baseProfile, []);
        expect(all.length).toBeGreaterThan(0);
        expect(all.every((a) => !a.unlocked)).toBe(true);
    });

    it("unlocks based on stats", () => {
        const achievements = computeAchievements(
            {
                totalQuizzesPlayed: 12,
                totalQuestionsAttempted: 100,
                totalCorrectAnswers: 85,
                currentStreak: 8,
                bestStreak: 8,
                favoriteAnime: ["Naruto", "Bleach", "One Piece", "HxH", "FMA"],
            },
            [],
        );
        const byId = Object.fromEntries(achievements.map((a) => [a.id, a.unlocked]));
        expect(byId["first-steps"]).toBe(true);
        expect(byId["getting-warm"]).toBe(true);
        expect(byId["quiz-master"]).toBe(false);
        expect(byId["sharpshooter"]).toBe(true);
        expect(byId["on-fire"]).toBe(true);
        expect(byId["unstoppable"]).toBe(false);
        expect(byId["curator"]).toBe(true);
    });
});

const gameWithRounds = (rounds: UserProfileGame["rounds"]): UserProfileGame => ({
    id: "g1",
    animeTitle: "Mixed",
    score: 0,
    timestamp: 0,
    rounds,
});

describe("accuracyByDifficulty", () => {
    it("aggregates per difficulty, ignoring missing difficulty as older games", () => {
        const games = [
            gameWithRounds([
                { id: "1", animeTitle: "Naruto", score: 1, difficulty: "easy", timestamp: 0 },
                { id: "2", animeTitle: "Naruto", score: 0, difficulty: "easy", timestamp: 0 },
                { id: "3", animeTitle: "Bleach", score: 1, difficulty: "hard", timestamp: 0 },
                { id: "4", animeTitle: "Bleach", score: 1, timestamp: 0 },
            ]),
        ];
        const rows = accuracyByDifficulty(games);
        expect(rows.find((r) => r.difficulty === "easy")).toMatchObject({ correct: 1, total: 2, accuracy: 50 });
        expect(rows.find((r) => r.difficulty === "hard")).toMatchObject({ correct: 1, total: 1, accuracy: 100 });
        expect(rows.find((r) => r.difficulty === "unknown")).toMatchObject({ correct: 1, total: 1 });
    });
});

describe("bestAnimeByAccuracy", () => {
    it("requires at least 3 attempts", () => {
        expect(bestAnimeByAccuracy([gameWithRounds([{ id: "1", animeTitle: "Naruto", score: 1, timestamp: 0 }])])).toBeNull();
    });

    it("picks the most accurate well-played anime", () => {
        const games = [
            gameWithRounds([
                { id: "1", animeTitle: "Naruto", score: 1, timestamp: 0 },
                { id: "2", animeTitle: "Naruto", score: 1, timestamp: 0 },
                { id: "3", animeTitle: "Naruto", score: 0, timestamp: 0 },
                { id: "4", animeTitle: "Bleach", score: 1, timestamp: 0 },
                { id: "5", animeTitle: "Bleach", score: 1, timestamp: 0 },
                { id: "6", animeTitle: "Bleach", score: 1, timestamp: 0 },
            ]),
        ];
        expect(bestAnimeByAccuracy(games)?.animeTitle).toBe("Bleach");
    });
});

describe("lastNDaysActivity", () => {
    it("zero-fills missing days in order", () => {
        const now = new Date(2026, 0, 10, 12);
        const todayKey = toDayKey(now.getTime());
        const days = lastNDaysActivity({ [todayKey]: 3 }, 7, now);
        expect(days).toHaveLength(7);
        expect(days[days.length - 1]).toMatchObject({ dayKey: todayKey, count: 3 });
        expect(days[0].count).toBe(0);
    });
});
