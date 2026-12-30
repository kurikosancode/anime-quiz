import { updateProfile } from "firebase/auth";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    limit as limitQuery,
    orderBy,
    query,
    setDoc,
    where,
    writeBatch,
} from "firebase/firestore";
import { auth, db, isFirebaseConfigured } from "../firebase/firebaseClient";
import { buildFavoriteAnime, calculateStreaks, computeAverageScore, toDayKey } from "../lib/stats";
import { isValidUsername, normalizeUsername, USERNAME_HINT } from "../lib/username";
import type { RoundResult } from "../types/game";

export interface StoredRound {
    id: string;
    animeTitle: string;
    characterName?: string;
    score: number;
    difficulty?: string;
    timestamp: number;
}

export interface UserProfileGame {
    id: string;
    animeTitle: string;
    score: number;
    timestamp: number;
    totalRounds?: number;
    rounds?: StoredRound[];
}

export interface UserProfileDocument {
    uid: string;
    username: string;
    usernameLower: string;
    email: string;
    provider: "password" | "google";
    createdAt: number;
    totalQuizzesPlayed: number;
    totalQuestionsAttempted: number;
    totalCorrectAnswers: number;
    /** Denormalized accuracy % so the leaderboard can query/sort by it. */
    averageScore: number;
    currentStreak: number;
    bestStreak: number;
    lastPlayedAt: number | null;
    favoriteAnime: string[];
    activityDays: string[];
    dailyActivityCounts: Record<string, number>;
    bio: string;
    avatarTheme: string;
}

export type UserProfileView = UserProfileDocument & {
    recentGames: UserProfileGame[];
};

export interface LeaderboardEntry {
    uid: string;
    username: string;
    averageScore: number;
    totalQuizzesPlayed: number;
    totalQuestionsAttempted: number;
    totalCorrectAnswers: number;
    avatarTheme?: string;
}

export type LeaderboardSort = "accuracy" | "quizzes" | "correct";

interface SeedProfileInput {
    uid: string;
    username: string;
    email: string;
    provider: "password" | "google";
}

interface RecordGameSessionInput {
    uid: string;
    username: string;
    email: string;
    provider?: "password" | "google";
    score: number;
    totalRounds?: number;
    rounds?: RoundResult[];
    difficulty?: string;
    timestamp?: number;
}

function emptyProfile(input: SeedProfileInput, createdAt = Date.now()): UserProfileDocument {
    return {
        uid: input.uid,
        username: input.username,
        usernameLower: normalizeUsername(input.username),
        email: input.email,
        provider: input.provider,
        createdAt,
        totalQuizzesPlayed: 0,
        totalQuestionsAttempted: 0,
        totalCorrectAnswers: 0,
        averageScore: 0,
        currentStreak: 0,
        bestStreak: 0,
        lastPlayedAt: null,
        favoriteAnime: [],
        activityDays: [],
        dailyActivityCounts: {},
        bio: "",
        avatarTheme: "violet",
    };
}

/** Merge a (possibly partial/legacy) stored doc over safe defaults. Read-only: never writes. */
function normalizeProfile(raw: Partial<UserProfileDocument>, fallback: SeedProfileInput): UserProfileDocument {
    const base = emptyProfile(fallback, typeof raw.createdAt === "number" ? raw.createdAt : Date.now());
    const merged: UserProfileDocument = {
        ...base,
        ...raw,
        uid: raw.uid ?? fallback.uid,
        username: raw.username ?? fallback.username,
        usernameLower: raw.usernameLower ?? normalizeUsername(raw.username ?? fallback.username),
        email: raw.email ?? fallback.email,
        provider: raw.provider ?? fallback.provider,
        averageScore: 0, // recomputed below from totals
        favoriteAnime: Array.isArray(raw.favoriteAnime) ? raw.favoriteAnime : [],
        activityDays: Array.isArray(raw.activityDays) ? raw.activityDays : [],
        dailyActivityCounts: raw.dailyActivityCounts ?? {},
        bio: typeof raw.bio === "string" ? raw.bio : "",
        avatarTheme: typeof raw.avatarTheme === "string" ? raw.avatarTheme : "violet",
    };
    merged.averageScore = computeAverageScore(merged.totalCorrectAnswers, merged.totalQuestionsAttempted);
    return merged;
}

async function readRawProfile(uid: string): Promise<Partial<UserProfileDocument> | null> {
    if (!isFirebaseConfigured || !db) return null;
    try {
        const snapshot = await getDoc(doc(db, "users", uid));
        return snapshot.exists() ? (snapshot.data() as Partial<UserProfileDocument>) : null;
    } catch {
        return null;
    }
}

async function fetchRecentGames(uid: string, cap = 50): Promise<UserProfileGame[]> {
    if (!isFirebaseConfigured || !db) return [];
    try {
        const gamesQuery = query(
            collection(db, "users", uid, "games"),
            orderBy("timestamp", "desc"),
            limitQuery(cap),
        );
        const snapshot = await getDocs(gamesQuery);
        return snapshot.docs.map((d) => d.data() as UserProfileGame);
    } catch {
        return [];
    }
}

/** Create the profile doc on first sign-in; afterwards only refresh identity fields. */
export async function seedUserProfileDocument(input: SeedProfileInput): Promise<void> {
    if (!isFirebaseConfigured || !db) return;
    try {
        const existing = await readRawProfile(input.uid);
        const createdAt = typeof existing?.createdAt === "number" ? existing.createdAt : Date.now();
        // Note: email is deliberately NOT stored in Firestore — profile docs are
        // publicly readable (leaderboard/other profiles), and the signed-in user's
        // email is always available from Firebase Auth instead.
        await setDoc(
            doc(db, "users", input.uid),
            {
                uid: input.uid,
                username: input.username,
                usernameLower: normalizeUsername(input.username),
                provider: input.provider,
                createdAt,
            },
            { merge: true },
        );
    } catch {
        // Profile seeding is best-effort; a later sign-in will retry.
    }
}

export async function getUserProfile(
    uid: string,
    fallback?: SeedProfileInput,
): Promise<UserProfileView | null> {
    if (!isFirebaseConfigured || !db) return null;
    const raw = await readRawProfile(uid);
    if (!raw) return null;

    const seed: SeedProfileInput = fallback ?? {
        uid,
        username: raw.username ?? "Player",
        email: raw.email ?? "",
        provider: raw.provider ?? "password",
    };
    const profile = normalizeProfile({ ...raw, uid }, seed);
    const recentGames = await fetchRecentGames(uid);
    return { ...profile, recentGames };
}

export async function findUserProfileByUsername(username: string): Promise<UserProfileView | null> {
    if (!isFirebaseConfigured || !db) return null;
    const usernameLower = normalizeUsername(username);
    if (!usernameLower) return null;

    try {
        const snapshot = await getDocs(
            query(collection(db, "users"), where("usernameLower", "==", usernameLower), limitQuery(1)),
        );
        if (snapshot.empty) return null;
        const raw = snapshot.docs[0].data() as Partial<UserProfileDocument>;
        const uid = raw.uid ?? snapshot.docs[0].id;
        return getUserProfile(uid, {
            uid,
            username: raw.username ?? username,
            email: raw.email ?? "",
            provider: raw.provider ?? "password",
        });
    } catch {
        return null;
    }
}

const LEADERBOARD_SORT_FIELDS: Record<LeaderboardSort, string> = {
    accuracy: "averageScore",
    quizzes: "totalQuizzesPlayed",
    correct: "totalCorrectAnswers",
};

/** Top players by the chosen metric, via a single indexed query (no full-collection scan). */
export async function getLeaderboard(limitCount = 25, sortBy: LeaderboardSort = "accuracy"): Promise<LeaderboardEntry[]> {
    if (!isFirebaseConfigured || !db) return [];
    try {
        const snapshot = await getDocs(
            query(
                collection(db, "users"),
                where(LEADERBOARD_SORT_FIELDS[sortBy], ">", 0),
                orderBy(LEADERBOARD_SORT_FIELDS[sortBy], "desc"),
                limitQuery(limitCount),
            ),
        );
        return snapshot.docs.map((d) => {
            const raw = d.data() as Partial<UserProfileDocument>;
            const attempted = raw.totalQuestionsAttempted ?? 0;
            return {
                uid: raw.uid ?? d.id,
                username: raw.username ?? "Player",
                averageScore:
                    typeof raw.averageScore === "number"
                        ? raw.averageScore
                        : computeAverageScore(raw.totalCorrectAnswers ?? 0, attempted),
                totalQuizzesPlayed: raw.totalQuizzesPlayed ?? 0,
                totalQuestionsAttempted: attempted,
                totalCorrectAnswers: raw.totalCorrectAnswers ?? 0,
                avatarTheme: raw.avatarTheme,
            };
        });
    } catch {
        return [];
    }
}

/**
 * Persist one finished quiz: writes the session doc and updated aggregates
 * atomically in a single batch.
 */
export async function recordGameSession(input: RecordGameSessionInput): Promise<void> {
    if (!isFirebaseConfigured || !db) return;

    const timestamp = input.timestamp ?? Date.now();
    const rounds: StoredRound[] = (input.rounds ?? []).map((round, index) => ({
        id: `${timestamp}-${index}`,
        animeTitle: round.animeTitle,
        characterName: round.characterName,
        score: round.correct ? 1 : 0,
        difficulty: round.difficulty ?? input.difficulty,
        timestamp: round.timestamp,
    }));
    const totalRounds = input.totalRounds ?? (rounds.length > 0 ? rounds.length : 1);
    const singleTitle = rounds.length > 0 && rounds.every((r) => r.animeTitle === rounds[0].animeTitle)
        ? rounds[0].animeTitle
        : undefined;

    const sessionEntry: UserProfileGame = {
        id: `${timestamp}-session`,
        animeTitle: singleTitle ?? (rounds.length > 1 ? "Mixed" : "Session"),
        score: input.score,
        timestamp,
        totalRounds,
        rounds,
    };

    const raw = (await readRawProfile(input.uid)) ?? {};
    const seed = normalizeProfile(
        { ...raw, uid: input.uid, username: input.username, email: input.email },
        {
            uid: input.uid,
            username: input.username,
            email: input.email,
            provider: input.provider ?? raw.provider ?? "password",
        },
    );

    const dayKey = toDayKey(timestamp);
    const activityDays = [...new Set([...seed.activityDays, dayKey])];
    const dailyActivityCounts = {
        ...seed.dailyActivityCounts,
        [dayKey]: (seed.dailyActivityCounts[dayKey] ?? 0) + 1,
    };
    const totalQuizzesPlayed = seed.totalQuizzesPlayed + 1;
    const totalQuestionsAttempted = seed.totalQuestionsAttempted + totalRounds;
    const totalCorrectAnswers = seed.totalCorrectAnswers + input.score;
    const streaks = calculateStreaks(activityDays, new Date(timestamp));

    const recentGames = await fetchRecentGames(input.uid);
    const favoriteAnime = buildFavoriteAnime([sessionEntry, ...recentGames]);

    const batch = writeBatch(db);
    batch.set(doc(db, "users", input.uid, "games", sessionEntry.id), sessionEntry);
    batch.set(
        doc(db, "users", input.uid),
        {
            uid: seed.uid,
            username: seed.username,
            usernameLower: seed.usernameLower,
            provider: seed.provider,
            createdAt: seed.createdAt,
            totalQuizzesPlayed,
            totalQuestionsAttempted,
            totalCorrectAnswers,
            averageScore: computeAverageScore(totalCorrectAnswers, totalQuestionsAttempted),
            currentStreak: streaks.currentStreak,
            bestStreak: Math.max(seed.bestStreak, streaks.bestStreak),
            lastPlayedAt: timestamp,
            favoriteAnime,
            activityDays,
            dailyActivityCounts,
        },
        { merge: true },
    );
    await batch.commit();
}

export async function updateUserSettings(input: {
    uid: string;
    username: string;
    bio?: string;
    avatarTheme?: string;
}): Promise<{ ok: boolean; message: string }> {
    if (!isFirebaseConfigured || !db) return { ok: false, message: "Firebase is not configured." };

    const username = input.username.trim();
    if (!isValidUsername(username)) {
        return { ok: false, message: `Invalid username. ${USERNAME_HINT}` };
    }

    try {
        const usernameLower = normalizeUsername(username);
        const existing = await getDocs(
            query(collection(db, "users"), where("usernameLower", "==", usernameLower), limitQuery(1)),
        );
        if (existing.docs.some((d) => d.id !== input.uid)) {
            return { ok: false, message: "Username is already taken." };
        }

        const patch: Record<string, string> = { username, usernameLower };
        if (typeof input.bio === "string") patch.bio = input.bio.slice(0, 160);
        if (typeof input.avatarTheme === "string") patch.avatarTheme = input.avatarTheme;
        await setDoc(doc(db, "users", input.uid), patch, { merge: true });

        if (auth?.currentUser && auth.currentUser.uid === input.uid) {
            await updateProfile(auth.currentUser, { displayName: username });
        }
        return { ok: true, message: "Settings saved successfully." };
    } catch {
        return { ok: false, message: "Failed to save settings. Please try again." };
    }
}
