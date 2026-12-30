import { createContext, useContext } from "react";
import type { GameResult, GameSession } from "../types/game";

export interface GameSessionContextType {
    session: GameSession | null;
    setSession: (session: GameSession | null) => void;
    result: GameResult | null;
    setResult: (result: GameResult | null) => void;
}

export const GameSessionContext = createContext<GameSessionContextType | undefined>(undefined);

export function useGameSession(): GameSessionContextType {
    const context = useContext(GameSessionContext);
    if (!context) throw new Error("useGameSession must be used within GameSessionProvider");
    return context;
}
