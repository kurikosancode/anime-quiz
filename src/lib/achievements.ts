import type { UserProfileGame } from "../services/userProfile";
import { computeAverageScore } from "./stats";

export interface Achievement {
    id: string;
    label: string;
    description: string;
    unlocked: boolean;
}

interface AchievementProfile {
    totalQuizzesPlayed: number;
    totalQuestionsAttempted: number;
    totalCorrectAnswers: number;
    currentStreak: number;
    bestStreak: number;
    favoriteAnime: string[];
}

export function computeAchievements(profile: AchievementProfile, recentGames: UserProfileGame[]): Achievement[] {
    const accuracy = computeAverageScore(profile.totalCorrectAnswers, profile.totalQuestionsAttempted);
    const distinctAnime = new Set<string>();
    for (const game of recentGames) {
        if (game.rounds && game.rounds.length > 0) {
            game.rounds.forEach((round) => distinctAnime.add(round.animeTitle));
        } else if (game.animeTitle && game.animeTitle !== "Mixed") {
            distinctAnime.add(game.animeTitle);
        }
    }

    return [
        {
            id: "first-steps",
            label: "First Steps",
            description: "Finish your first quiz",
            unlocked: profile.totalQuizzesPlayed >= 1,
        },
        {
            id: "getting-warm",
            label: "Getting Warm",
            description: "Finish 10 quizzes",
            unlocked: profile.totalQuizzesPlayed >= 10,
        },
        {
            id: "quiz-master",
            label: "Quiz Master",
            description: "Finish 50 quizzes",
            unlocked: profile.totalQuizzesPlayed >= 50,
        },
        {
            id: "sharpshooter",
            label: "Sharpshooter",
            description: "80%+ accuracy over 20+ questions",
            unlocked: profile.totalQuestionsAttempted >= 20 && accuracy >= 80,
        },
        {
            id: "flawless",
            label: "Flawless",
            description: "100% accuracy over 20+ questions",
            unlocked: profile.totalQuestionsAttempted >= 20 && accuracy >= 100,
        },
        {
            id: "on-fire",
            label: "On Fire",
            description: "Reach a 7-day streak",
            unlocked: profile.bestStreak >= 7,
        },
        {
            id: "unstoppable",
            label: "Unstoppable",
            description: "Reach a 30-day streak",
            unlocked: profile.bestStreak >= 30,
        },
        {
            id: "explorer",
            label: "Explorer",
            description: "Play 10 different anime",
            unlocked: distinctAnime.size >= 10,
        },
        {
            id: "curator",
            label: "Curator",
            description: "Discover 5 favourite anime",
            unlocked: profile.favoriteAnime.length >= 5,
        },
        {
            id: "century",
            label: "Century",
            description: "Answer 100 questions correctly",
            unlocked: profile.totalCorrectAnswers >= 100,
        },
    ];
}
