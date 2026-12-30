import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useGameSession } from "../contexts/game-session-context";
import paths from "../constants/paths";

/** /play needs a configured session (guests included); auth is not required. */
export default function ProtectedPlayRoute({ children }: { children: ReactNode }) {
    const { session } = useGameSession();

    if (!session) {
        return <Navigate to={paths.lobby} replace />;
    }
    return <>{children}</>;
}
