import { describe, expect, it } from "vitest";
import { getPoolByDifficulty, pickBestMatchMedia } from "../src/api/AnimeCharacterFetcher";
import type { AnimeCharacterNode } from "../src/types/animeApi";

const characters: AnimeCharacterNode[] = Array.from({ length: 10 }, (_, i) => ({
    name: { full: `Char${i}` },
    favourites: 100 - i * 10,
    image: { large: `https://example.com/${i}.png` },
}));

describe("getPoolByDifficulty", () => {
    it("easy takes roughly the top 30% most popular", () => {
        const pool = getPoolByDifficulty(characters, "easy");
        expect(pool.map((c) => c.name?.full)).toEqual(["Char0", "Char1", "Char2"]);
    });

    it("medium takes roughly the top 65%", () => {
        const pool = getPoolByDifficulty(characters, "medium");
        expect(pool).toHaveLength(7);
        expect(pool[0].name?.full).toBe("Char0");
    });

    it("hard returns everyone, unsorted", () => {
        const pool = getPoolByDifficulty(characters, "hard");
        expect(pool).toHaveLength(10);
    });

    it("handles empty input", () => {
        expect(getPoolByDifficulty([], "easy")).toEqual([]);
    });
});

describe("pickBestMatchMedia", () => {
    const media = [
        { id: 1, title: { english: "Bleach" }, synonyms: [] },
        { id: 2, title: { english: "Naruto" }, synonyms: ["Naruto: Shippuuden"] },
        { id: 3, title: { romaji: "Shingeki no Kyojin" }, synonyms: ["Attack on Titan"] },
    ];

    it("prefers an exact english/romaji match over first result", () => {
        expect(pickBestMatchMedia(media, "Naruto")?.id).toBe(2);
        expect(pickBestMatchMedia(media, "Shingeki no Kyojin")?.id).toBe(3);
    });

    it("matches synonyms", () => {
        expect(pickBestMatchMedia(media, "Attack on Titan")?.id).toBe(3);
    });

    it("falls back to the first result when nothing matches", () => {
        expect(pickBestMatchMedia(media, "One Piece")?.id).toBe(1);
    });

    it("returns null for empty input", () => {
        expect(pickBestMatchMedia(undefined, "Naruto")).toBeNull();
        expect(pickBestMatchMedia([], "Naruto")).toBeNull();
    });
});
