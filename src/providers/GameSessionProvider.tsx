import { useEffect, useState, type ReactNode } from "react";
import type { GameResult, GameSession } from "../types/game";
import { GameSessionContext } from "../contexts/game-session-context";

const SESSION_KEY = "aniquiz-session";
const RESULT_KEY = "aniquiz-result";

function readStorage<T>(key: string): T | null {
    try {
        const raw = sessionStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
    } catch {
        return null;
    }
}

export function GameSessionProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<GameSession | null>(() => readStorage<GameSession>(SESSION_KEY));
    const [result, setResult] = useState<GameResult | null>(() => readStorage<GameResult>(RESULT_KEY));

    useEffect(() => {
        try {
            if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
            else sessionStorage.removeItem(SESSION_KEY);
        } catch {
            // storage unavailable (private mode, quota) — session just won't persist
        }
    }, [session]);

    useEffect(() => {
        try {
            if (result) sessionStorage.setItem(RESULT_KEY, JSON.stringify(result));
            else sessionStorage.removeItem(RESULT_KEY);
        } catch {
            // see above
        }
    }, [result]);

    return (
        <GameSessionContext.Provider value={{ session, setSession, result, setResult }}>
            {children}
        </GameSessionContext.Provider>
    );
}
