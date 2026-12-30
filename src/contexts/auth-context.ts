import { createContext, useContext } from "react";
import type { PublicPlayer } from "../auth/playerAuth";

export interface AuthContextType {
    player: PublicPlayer | null;
    /** True until the first auth-state callback fires. */
    loading: boolean;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth(): AuthContextType {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used within AuthProvider");
    return context;
}
