import axios from "axios";
import api from "../constants/api";
import AnimeCache from "../cache/AnimeCache";
import random, { shuffleArray, type Rng } from "../utils/random";
import { getCharacterCacheKey } from "./cacheKeys";
import type { AniListCharactersResponse, AniListMedia, AnimeCharacterNode } from "../types/animeApi";
import type { Difficulty } from "../types/game";

export class AnimeFetchingError extends Error {
    constructor(message = "Error fetching data.") {
        super(message);
        this.name = "AnimeFetchingError";
    }
}

export interface QuizQuestionData {
    correctName: string;
    correctImageUrl: string;
    /** 4 shuffled choices including the correct answer. */
    choices: string[];
}

export interface CharacterOption {
    name: string;
    imageUrl: string;
}

export interface CharacterSet {
    correct: CharacterOption;
    /** 4 shuffled options (incl. correct), all with images. */
    options: CharacterOption[];
}

const MAX_CHOICES = 4;
const MAX_PAGES = 2;
const PER_PAGE = 25;

/** Difficulty pools: easy = most popular characters, hard = anyone. */
export function getPoolByDifficulty(
    characterList: AnimeCharacterNode[],
    difficulty: Difficulty,
): AnimeCharacterNode[] {
    if (characterList.length === 0) return [];
    if (difficulty === "hard") return characterList;

    const sorted = [...characterList].sort((a, b) => (b.favourites || 0) - (a.favourites || 0));
    const fraction = difficulty === "easy" ? 0.3 : 0.65;
    const cutoff = Math.max(1, Math.ceil(sorted.length * fraction));
    return sorted.slice(0, cutoff);
}

export function normalizeTitle(title: string): string {
    return title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

/**
 * Pick the AniList media whose title best matches the searched title,
 * instead of blindly taking the first search result.
 */
export function pickBestMatchMedia(media: AniListMedia[] | undefined, searchTitle: string): AniListMedia | null {
    if (!media || media.length === 0) return null;
    const target = normalizeTitle(searchTitle);

    let best: AniListMedia | null = null;
    let bestScore = -1;
    for (const candidate of media) {
        const names = [
            candidate.title?.english,
            candidate.title?.romaji,
            candidate.title?.native,
            ...(candidate.synonyms ?? []),
        ]
            .filter((name): name is string => Boolean(name))
            .map(normalizeTitle);

        let score = 0;
        for (const name of names) {
            if (name === target) score = Math.max(score, 100);
            else if (name.includes(target) || target.includes(name)) score = Math.max(score, 50);
            else if (name.split(" ").some((word) => word.length > 2 && target.includes(word))) score = Math.max(score, 20);
        }
        if (score > bestScore) {
            bestScore = score;
            best = candidate;
        }
    }
    return best ?? media[0];
}

export class AnimeCharacterFetcher {
    private usedCharacters = new Set<string>();

    public async getRandomCharacterForQuiz(
        animeTitle: string,
        difficulty: Difficulty,
        rng: Rng = Math.random,
    ): Promise<QuizQuestionData> {
        const set = await this.getCharacterSet(animeTitle, difficulty, rng);
        return {
            correctName: set.correct.name,
            correctImageUrl: set.correct.imageUrl,
            choices: set.options.map((option) => option.name),
        };
    }

    /**
     * Correct character + 3 distractors, all with images — powers classic,
     * reverse and image-choice questions.
     */
    public async getCharacterSet(
        animeTitle: string,
        difficulty: Difficulty,
        rng: Rng = Math.random,
    ): Promise<CharacterSet> {
        const allCharacters = await this.getListOfCharacters(animeTitle);
        const withImages = allCharacters.filter((c) => c.name?.full && c.image?.large);
        if (withImages.length < MAX_CHOICES) {
            throw new AnimeFetchingError("Not enough characters with images for this anime.");
        }

        const pool = getPoolByDifficulty(withImages, difficulty);
        const correctNode = this.chooseCorrectCharacter(pool.length > 0 ? pool : withImages, rng);
        const correct: CharacterOption = {
            name: correctNode.name!.full!,
            imageUrl: correctNode.image!.large!,
        };

        const options: CharacterOption[] = [correct];
        const seen = new Set([correct.name]);
        let attempts = 0;
        while (options.length < MAX_CHOICES && attempts < 300) {
            attempts += 1;
            const candidate = random.getRandom(withImages, rng);
            const name = candidate.name!.full!;
            if (seen.has(name)) continue;
            seen.add(name);
            options.push({ name, imageUrl: candidate.image!.large! });
        }
        if (options.length < MAX_CHOICES) {
            throw new AnimeFetchingError("Not enough characters to build a question for this anime.");
        }

        return { correct, options: shuffleArray(options, rng) };
    }

    private chooseCorrectCharacter(characterList: AnimeCharacterNode[], rng: Rng = Math.random): AnimeCharacterNode {
        if (characterList.length === 0) {
            throw new AnimeFetchingError("No characters were found for the selected anime.");
        }
        if (this.usedCharacters.size >= characterList.length) {
            this.usedCharacters.clear();
        }

        let character = random.getRandom(characterList, rng);
        let guard = 0;
        while (this.usedCharacters.has(character.name?.full || "Unknown") && guard < 100) {
            character = random.getRandom(characterList, rng);
            guard += 1;
        }
        this.usedCharacters.add(character.name?.full || "Unknown");
        return character;
    }

    private async getListOfCharacters(animeTitle: string): Promise<AnimeCharacterNode[]> {
        const cacheKey = getCharacterCacheKey(animeTitle);
        const cached = AnimeCache.get<AnimeCharacterNode[]>(cacheKey);
        if (cached) return cached;

        const allCharacters: AnimeCharacterNode[] = [];
        for (let page = 1; page <= MAX_PAGES; page += 1) {
            const nodes = await this.getJsonPage(animeTitle, page);
            if (!nodes) break;
            allCharacters.push(...nodes);
            if (nodes.length < PER_PAGE) break;
        }

        if (allCharacters.length === 0) {
            throw new AnimeFetchingError("No characters were found for the selected anime.");
        }

        AnimeCache.set(cacheKey, allCharacters);
        return allCharacters;
    }

    private async getJsonPage(animeTitle: string, page: number): Promise<AnimeCharacterNode[] | null> {
        const query = `
      query ($search: String, $page: Int, $perPage: Int) {
        Page {
          media(search: $search, type: ANIME) {
            id
            title { english romaji native }
            synonyms
            characters(page: $page, perPage: $perPage) {
              nodes {
                name { full }
                favourites
                image { large }
              }
            }
          }
        }
      }
    `;

        try {
            const response = await axios.post<AniListCharactersResponse>(
                api.apiUrl,
                { query, variables: { search: animeTitle, page, perPage: PER_PAGE } },
                { timeout: 10_000 },
            );
            const media = pickBestMatchMedia(response.data.data?.Page?.media, animeTitle);
            return media?.characters?.nodes ?? [];
        } catch {
            return null;
        }
    }
}
