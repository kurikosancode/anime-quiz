import { AnimeCharacterFetcher } from "../../api/AnimeCharacterFetcher";
import { fetchAnime } from "../../api/AnimeFetcher";
import { shuffleArray, seededRng, type Rng } from "../../utils/random";
import { toDayKey } from "../../lib/stats";
import type { Difficulty, GameMode, QuizQuestion } from "../../types/game";

export interface GenerateOptions {
    mode: GameMode;
    animeNames: string[];
    difficulty: Difficulty;
    count: number;
    rng?: Rng;
    /** YYYY-MM-DD for daily mode. */
    dailyDate?: string;
}

const ENDLESS_QUESTIONS = 60;

async function fillerTitles(exclude: string[], rng: Rng): Promise<string[]> {
    const popular = await fetchAnime("", 25);
    const titles = popular.map((a) => a.animeName).filter((title) => !exclude.includes(title));
    return shuffleArray(titles, rng);
}

async function buildQuestion(
    fetcher: AnimeCharacterFetcher,
    kind: QuizQuestion["kind"],
    animeTitle: string,
    difficulty: Difficulty,
    rng: Rng,
    fillers: string[],
): Promise<QuizQuestion> {
    const set = await fetcher.getCharacterSet(animeTitle, difficulty, rng);

    if (kind === "reverse") {
        const distractors = fillers.filter((title) => title !== animeTitle).slice(0, 3);
        if (distractors.length < 3) {
            throw new Error("Not enough anime to build a reverse question.");
        }
        return {
            kind,
            animeTitle,
            characterName: set.correct.name,
            imageUrl: set.correct.imageUrl,
            correctAnswer: animeTitle,
            choices: shuffleArray([animeTitle, ...distractors], rng),
        };
    }

    if (kind === "image") {
        return {
            kind,
            animeTitle,
            characterName: set.correct.name,
            imageUrl: set.correct.imageUrl,
            promptText: set.correct.name,
            correctAnswer: set.correct.name,
            choices: set.options.map((option) => option.name),
            choiceImages: set.options.map((option) => ({ label: option.name, imageUrl: option.imageUrl })),
        };
    }

    return {
        kind: "classic",
        animeTitle,
        characterName: set.correct.name,
        imageUrl: set.correct.imageUrl,
        correctAnswer: set.correct.name,
        choices: set.options.map((option) => option.name),
    };
}

/** Generate a full question set for a mode. Throws if a question can't be built. */
export async function generateQuestions(options: GenerateOptions): Promise<QuizQuestion[]> {
    const fetcher = new AnimeCharacterFetcher();
    const count = options.mode === "endless" ? ENDLESS_QUESTIONS : options.count;

    let { animeNames } = options;
    let kind: QuizQuestion["kind"] = "classic";
    let rng: Rng = options.rng ?? Math.random;

    if (options.mode === "reverse") kind = "reverse";
    if (options.mode === "image") kind = "image";

    if (options.mode === "daily") {
        const dateKey = options.dailyDate ?? toDayKey(Date.now());
        rng = seededRng(`aniquiz-daily-${dateKey}`);
        const popular = await fetchAnime("", 25);
        const titles = popular.map((a) => a.animeName);
        if (titles.length === 0) throw new Error("Couldn't load today's anime list. Please try again.");
        animeNames = shuffleArray(titles, rng).slice(0, 5);
        kind = "classic";
    }

    if (animeNames.length === 0) {
        throw new Error("Please select at least one anime in the lobby first.");
    }

    const fillers = kind === "reverse" ? await fillerTitles(animeNames, rng) : [];

    const questions: QuizQuestion[] = [];
    let attempts = 0;
    while (questions.length < count && attempts < count * 4) {
        attempts += 1;
        const animeTitle = animeNames[Math.floor(rng() * animeNames.length)];
        try {
            const question = await buildQuestion(fetcher, kind, animeTitle, options.difficulty, rng, fillers);
            // Avoid repeating the same correct character back-to-back
            const previous = questions[questions.length - 1];
            if (previous && previous.correctAnswer === question.correctAnswer && previous.animeTitle === question.animeTitle) {
                continue;
            }
            questions.push(question);
        } catch {
            // Skip unbuildable anime (too few characters) and try another.
            continue;
        }
    }

    if (questions.length === 0) {
        throw new Error("Couldn't build any questions for that selection. Try different anime.");
    }
    return questions;
}
