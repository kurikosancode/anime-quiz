import { useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import Home from "../pages/Home";
import About from "../pages/About";
import Lobby from "../pages/lobby/Lobby";
import Play from "../pages/play/Play";
import PlayResults from "../pages/play/Results";
import Profile from "../pages/Profile";
import UserSearch from "../pages/UserSearch.tsx";
import Leaderboard from "../pages/Leaderboard";
import Settings from "../pages/Settings.tsx";
import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import NotFound from "../pages/NotFound";
import paths from "../constants/paths";
import MainLayout from "../layouts/MainLayout";
import { AuthProvider } from "../providers/AuthProvider";
import { GameSessionProvider } from "../providers/GameSessionProvider";
import { useAuth } from "../contexts/auth-context";
import ProtectedPlayRoute from "../components/ProtectedPlayRoute";
import ProtectedAuthRoute from "../components/ProtectedAuthRoute";

function RootRedirect() {
    const { player, loading } = useAuth();
    const navigate = useNavigate();

    useEffect(() => {
        if (loading) return;
        navigate(player ? paths.lobby : paths.home, { replace: true });
    }, [loading, navigate, player]);

    return null;
}

export default function AppRoutes() {
    return (
        <AuthProvider>
            <GameSessionProvider>
                <Routes>
                    <Route element={<MainLayout />}>
                        <Route path="/" element={<RootRedirect />} />
                        <Route path={paths.home} element={<Home />} />
                        <Route path={paths.about} element={<About />} />
                        <Route
                            path={paths.play}
                            element={
                                <ProtectedPlayRoute>
                                    <Play />
                                </ProtectedPlayRoute>
                            }
                        />
                        <Route path={paths.playResults} element={<PlayResults />} />
                        <Route path={paths.lobby} element={<Lobby />} />
                        <Route path={paths.userSearch} element={<UserSearch />} />
                        <Route path={paths.profile} element={<Profile />} />
                        <Route path={`${paths.profile}/:uid`} element={<Profile />} />
                        <Route path={paths.leaderboard} element={<Leaderboard />} />
                        <Route
                            path={paths.settings}
                            element={
                                <ProtectedAuthRoute>
                                    <Settings />
                                </ProtectedAuthRoute>
                            }
                        />
                        <Route path={paths.login} element={<Login />} />
                        <Route path={paths.register} element={<Register />} />
                        <Route path="*" element={<NotFound />} />
                    </Route>
                </Routes>
            </GameSessionProvider>
        </AuthProvider>
    );
}
