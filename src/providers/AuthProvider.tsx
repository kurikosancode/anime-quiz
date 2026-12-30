import { useEffect, useState, type ReactNode } from "react";
import { subscribeToAuthState, type PublicPlayer } from "../auth/playerAuth";
import { AuthContext } from "../contexts/auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
    const [player, setPlayer] = useState<PublicPlayer | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        return subscribeToAuthState((next) => {
            setPlayer(next);
            setLoading(false);
        });
    }, []);

    return <AuthContext.Provider value={{ player, loading }}>{children}</AuthContext.Provider>;
}
