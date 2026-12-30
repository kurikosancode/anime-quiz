import { Link } from "react-router-dom";
import paths from "../constants/paths";

export default function NotFound() {
    return (
        <div className="page-shell">
            <div className="empty-state">
                <h1>404 — Page not found</h1>
                <p>This page wandered off. Head back and keep quizzing.</p>
                <Link className="btn btn-primary" to={paths.home}>
                    Back home
                </Link>
            </div>
        </div>
    );
}
