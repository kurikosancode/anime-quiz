export type Difficulty = "easy" | "medium" | "hard";

/** classic = name the character · reverse = name the anime · image = pick the picture
 *  daily = seeded classic set · endless = survive 3 mistakes · versus = realtime duel */
export type GameMode = "classic" | "reverse" | "image" | "daily" | "endless" | "versus";

export interface GameSettings {
    difficulty: Difficulty;
    /** Seconds per round. */
    timeLimit: number;
    /** Number of questions in a session (ignored in endless mode). */
    questionCount: number;
    mode: GameMode;
    sound: boolean;
}

export interface GameSession {
    animeNames: string[];
    settings: GameSettings;
    startedAt: number;
    /** Set for versus mode: the Firestore room code. */
    versusCode?: string;
    /** YYYY-MM-DD seed date for daily mode. */
    dailyDate?: string;
}

export interface ChoiceImage {
    label: string;
    imageUrl: string;
}

export interface QuizQuestion {
    /** How this individual question is asked. */
    kind: "classic" | "reverse" | "image";
    animeTitle: string;
    characterName: string;
    /** Prompt image (classic/reverse). In image mode this is the correct picture. */
    imageUrl: string;
    /** Image mode: the character name the player must find. */
    promptText?: string;
    correctAnswer: string;
    choices: string[];
    choiceImages?: ChoiceImage[];
}

export interface RoundResult {
    animeTitle: string;
    characterName?: string;
    correct: boolean;
    difficulty?: Difficulty;
    timestamp: number;
}

export interface GameResult {
    score: number;
    totalRounds: number;
    rounds: RoundResult[];
    finishedAt: number;
    mode?: GameMode;
    versusCode?: string;
}
