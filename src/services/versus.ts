import {
    collection,
    doc,
    getDoc,
    getDocs,
    limit as limitQuery,
    onSnapshot,
    orderBy,
    query,
    setDoc,
    updateDoc,
    where,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "../firebase/firebaseClient";
import type { GameSettings, QuizQuestion } from "../types/game";

export interface VersusPlayerProgress {
    username: string;
    score: number;
    answered: number;
    finished: boolean;
    finishedAt: number | null;
}

export interface VersusRoom {
    code: string;
    hostUid: string;
    hostName: string;
    guestUid: string | null;
    guestName: string | null;
    /** Specific friend challenged (optional). */
    inviteeUid: string | null;
    inviteeName: string | null;
    status: "waiting" | "playing" | "finished";
    animeNames: string[];
    settings: GameSettings;
    questions: QuizQuestion[];
    players: Record<string, VersusPlayerProgress>;
    createdAt: number;
}

const ROOMS = "rooms";
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateRoomCode(): string {
    let code = "";
    for (let i = 0; i < 6; i += 1) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return code;
}

export async function createVersusRoom(input: {
    hostUid: string;
    hostName: string;
    animeNames: string[];
    settings: GameSettings;
    questions: QuizQuestion[];
    inviteeUid?: string;
    inviteeName?: string;
}): Promise<string | null> {
    if (!isFirebaseConfigured || !db) return null;
    const code = generateRoomCode();
    const room: VersusRoom = {
        code,
        hostUid: input.hostUid,
        hostName: input.hostName,
        guestUid: null,
        guestName: null,
        inviteeUid: input.inviteeUid ?? null,
        inviteeName: input.inviteeName ?? null,
        status: "waiting",
        animeNames: input.animeNames,
        settings: input.settings,
        questions: input.questions,
        players: {
            [input.hostUid]: { username: input.hostName, score: 0, answered: 0, finished: false, finishedAt: null },
        },
        createdAt: Date.now(),
    };
    await setDoc(doc(db, ROOMS, code), room);
    return code;
}

export async function getVersusRoom(code: string): Promise<VersusRoom | null> {
    if (!isFirebaseConfigured || !db) return null;
    try {
        const snapshot = await getDoc(doc(db, ROOMS, code.toUpperCase()));
        return snapshot.exists() ? (snapshot.data() as VersusRoom) : null;
    } catch {
        return null;
    }
}

export async function joinVersusRoom(
    code: string,
    uid: string,
    username: string,
): Promise<{ ok: boolean; message: string; room?: VersusRoom }> {
    if (!isFirebaseConfigured || !db) return { ok: false, message: "Firebase is not configured." };
    const normalized = code.trim().toUpperCase();
    const room = await getVersusRoom(normalized);
    if (!room) return { ok: false, message: "Room not found. Check the code and try again." };
    if (room.hostUid === uid) return { ok: false, message: "You created this room — share the code with a friend." };
    if (room.guestUid && room.guestUid !== uid) return { ok: false, message: "This room already has two players." };
    if (room.status === "finished") return { ok: false, message: "This match is already finished." };

    await updateDoc(doc(db, ROOMS, normalized), {
        guestUid: uid,
        guestName: username,
        [`players.${uid}`]: { username, score: 0, answered: 0, finished: false, finishedAt: null },
    });
    return { ok: true, message: "Joined room.", room: { ...room, guestUid: uid, guestName: username } };
}

export async function startVersusRoom(code: string): Promise<void> {
    if (!isFirebaseConfigured || !db) return;
    await updateDoc(doc(db, ROOMS, code.toUpperCase()), { status: "playing" });
}

export async function updateVersusProgress(
    code: string,
    uid: string,
    username: string,
    score: number,
    answered: number,
    finished: boolean,
    finishedAt: number | null = null,
): Promise<void> {
    if (!isFirebaseConfigured || !db) return;
    try {
        await updateDoc(doc(db, ROOMS, code.toUpperCase()), {
            [`players.${uid}`]: { username, score, answered, finished, finishedAt },
        });
    } catch {
        // Progress sync is best-effort.
    }
}

export function subscribeVersusRoom(code: string, onChange: (room: VersusRoom | null) => void): () => void {
    if (!isFirebaseConfigured || !db) {
        onChange(null);
        return () => {};
    }
    return onSnapshot(
        doc(db, ROOMS, code.toUpperCase()),
        (snapshot) => onChange(snapshot.exists() ? (snapshot.data() as VersusRoom) : null),
        () => onChange(null),
    );
}

/** Challenges sent to this user (waiting for them to accept). */
export async function listChallengesForUser(uid: string): Promise<VersusRoom[]> {
    if (!isFirebaseConfigured || !db) return [];
    try {
        const snapshot = await getDocs(
            query(
                collection(db, ROOMS),
                where("inviteeUid", "==", uid),
                orderBy("createdAt", "desc"),
                limitQuery(10),
            ),
        );
        return snapshot.docs
            .map((d) => d.data() as VersusRoom)
            .filter((room) => room.status === "waiting" && !room.guestUid);
    } catch {
        return [];
    }
}
