import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/auth-context";
import paths from "../constants/paths";

export default function ProtectedAuthRoute({ children }: { children: ReactNode }) {
    const { player, loading } = useAuth();

    if (loading) return null;
    if (!player) return <Navigate to={paths.login} replace />;
    return <>{children}</>;
}
