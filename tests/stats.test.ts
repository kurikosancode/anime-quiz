import { describe, expect, it } from "vitest";
import { buildFavoriteAnime, calculateStreaks, computeAverageScore, toDayKey } from "../src/lib/stats";
import { isValidUsername, normalizeUsername } from "../src/lib/username";
import type { UserProfileGame } from "../src/services/userProfile";

describe("toDayKey", () => {
    it("formats local dates as YYYY-MM-DD", () => {
        expect(toDayKey(new Date(2026, 0, 5, 23, 59).getTime())).toBe("2026-01-05");
        expect(toDayKey(new Date(2026, 11, 25).getTime())).toBe("2026-12-25");
    });
});

describe("calculateStreaks", () => {
    const now = new Date(2026, 0, 10, 12); // Jan 10, 2026

    it("returns zeros for no activity", () => {
        expect(calculateStreaks([], now)).toEqual({ currentStreak: 0, bestStreak: 0 });
    });

    it("counts a run ending today as current", () => {
        const days = ["2026-01-08", "2026-01-09", "2026-01-10"];
        expect(calculateStreaks(days, now)).toEqual({ currentStreak: 3, bestStreak: 3 });
    });

    it("still counts if the last activity was yesterday", () => {
        const days = ["2026-01-08", "2026-01-09"];
        expect(calculateStreaks(days, now).currentStreak).toBe(2);
    });

    it("resets current streak after a missed day but keeps the best", () => {
        const days = ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-08"];
        const result = calculateStreaks(days, now);
        expect(result.currentStreak).toBe(0);
        expect(result.bestStreak).toBe(3);
    });

    it("deduplicates days", () => {
        const days = ["2026-01-10", "2026-01-10", "2026-01-09"];
        expect(calculateStreaks(days, now).currentStreak).toBe(2);
    });
});

describe("buildFavoriteAnime", () => {
    const game = (partial: Partial<UserProfileGame>): UserProfileGame => ({
        id: "1",
        animeTitle: "Naruto",
        score: 3,
        timestamp: 0,
        ...partial,
    });

    it("counts per-round titles from session rounds", () => {
        const games = [
            game({
                animeTitle: "Mixed",
                rounds: [
                    { id: "a", animeTitle: "Naruto", score: 1, timestamp: 0 },
                    { id: "b", animeTitle: "Bleach", score: 0, timestamp: 0 },
                    { id: "c", animeTitle: "Naruto", score: 1, timestamp: 0 },
                ],
            }),
        ];
        expect(buildFavoriteAnime(games)).toEqual(["Naruto", "Bleach"]);
    });

    it("falls back to the session title for single-anime games and ignores Mixed", () => {
        const games = [game({ animeTitle: "One Piece" }), game({ animeTitle: "Mixed" })];
        expect(buildFavoriteAnime(games)).toEqual(["One Piece"]);
    });
});

describe("computeAverageScore", () => {
    it("is 0 with no attempts", () => {
        expect(computeAverageScore(0, 0)).toBe(0);
    });

    it("returns a percentage", () => {
        expect(computeAverageScore(7, 10)).toBe(70);
    });
});

describe("username helpers", () => {
    it("normalizes case and whitespace", () => {
        expect(normalizeUsername("  KuRiKo ")).toBe("kuriko");
    });

    it("enforces 3–20 word characters", () => {
        expect(isValidUsername("kuriko_7")).toBe(true);
        expect(isValidUsername("ab")).toBe(false);
        expect(isValidUsername("has space")).toBe(false);
        expect(isValidUsername("this_username_is_way_too_long")).toBe(false);
    });
});
