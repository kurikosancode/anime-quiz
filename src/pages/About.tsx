import { Link } from "react-router-dom";
import paths from "../constants/paths";

export default function About() {
    return (
        <div className="page-shell">
            <h1>About AniQuiz</h1>
            <p style={{ color: "var(--text-secondary)", maxWidth: "42rem" }}>
                AniQuiz is a fast-paced anime character guessing game. Pick the anime you
                love, choose your difficulty and time limit, then name the character in
                the picture before the timer runs out.
            </p>

            <div className="card-surface" style={{ padding: "1.25rem", marginTop: "1.5rem", maxWidth: "42rem" }}>
                <h2>How it works</h2>
                <ol>
                    <li>Search and select anime in the lobby.</li>
                    <li>Pick a difficulty, time limit, and question count.</li>
                    <li>Guess each character — popular characters appear on easy, obscure ones on hard.</li>
                    <li>Sign in to save your scores, build streaks, and climb the leaderboard.</li>
                </ol>
            </div>

            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem", flexWrap: "wrap" }}>
                <Link className="btn btn-primary" to={paths.lobby}>
                    Play now
                </Link>
                <Link className="btn btn-secondary" to={paths.leaderboard}>
                    Leaderboard
                </Link>
                <Link className="btn btn-ghost" to={paths.home}>
                    Home
                </Link>
            </div>

            <p style={{ color: "var(--text-muted)", marginTop: "2rem", fontSize: "0.9rem" }}>
                Anime data and character art are provided by the Jikan (MyAnimeList) and
                AniList APIs. AniQuiz is a fan-made quiz and is not affiliated with either.
            </p>
        </div>
    );
}
