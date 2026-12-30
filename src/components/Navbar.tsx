import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import navbarConstants from "../constants/navbar-constants";
import websiteInfo from "../constants/website-info";
import paths from "../constants/paths";
import { logoutPlayer } from "../auth/playerAuth";
import { useAuth } from "../contexts/auth-context";
import { getPendingRequestsForUser } from "../services/friends";
import styles from "./Navbar.module.css";

const NAV_LINKS = [
    { label: "Home", to: paths.home },
    { label: "Play", to: paths.lobby },
    { label: "Users", to: paths.userSearch, badge: true },
    { label: "Leaderboard", to: paths.leaderboard },
    { label: "About", to: paths.about },
] as const;

export default function Navbar() {
    const [open, setOpen] = useState(false);
    const [profileMenuOpen, setProfileMenuOpen] = useState(false);
    const [pendingCount, setPendingCount] = useState(0);
    const { player } = useAuth();
    const isLoggedIn = player !== null;

    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth > navbarConstants.smallWindow) setOpen(false);
        };
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    useEffect(() => {
        if (!player) {
            setProfileMenuOpen(false);
            setPendingCount(0);
            return;
        }
        let cancelled = false;
        void getPendingRequestsForUser(player.id).then((requests) => {
            if (!cancelled) setPendingCount(requests.length);
        });
        return () => {
            cancelled = true;
        };
    }, [player]);

    useEffect(() => {
        const handleWindowClick = (event: MouseEvent) => {
            const target = event.target as HTMLElement | null;
            if (target && !target.closest("[data-profile-menu]")) setProfileMenuOpen(false);
        };
        window.addEventListener("click", handleWindowClick);
        return () => window.removeEventListener("click", handleWindowClick);
    }, []);

    const handleLogout = async () => {
        await logoutPlayer();
        setProfileMenuOpen(false);
        setOpen(false);
    };

    const [isLight, setIsLight] = useState(() => document.documentElement.dataset.theme === "light");
    const toggleTheme = () => {
        const next = !isLight;
        setIsLight(next);
        if (next) {
            document.documentElement.dataset.theme = "light";
            localStorage.setItem("aniquiz-theme", "light");
        } else {
            delete document.documentElement.dataset.theme;
            localStorage.setItem("aniquiz-theme", "dark");
        }
    };

    const close = () => setOpen(false);

    const renderLinks = (className: string) =>
        NAV_LINKS.map((link) => (
            <Link key={link.to} to={link.to} className={className} onClick={close}>
                {link.label}
                {"badge" in link && link.badge && pendingCount > 0 && (
                    <span className={styles.navBadge} aria-label={`${pendingCount} pending friend requests`}>
                        {pendingCount}
                    </span>
                )}
            </Link>
        ));

    const renderAuth = (className: string) =>
        !isLoggedIn ? (
            <>
                <Link to={paths.login} className={className} onClick={close}>
                    Login
                </Link>
                <Link to={paths.register} className={className} onClick={close}>
                    Register
                </Link>
            </>
        ) : (
            <div className={styles.profileMenuWrap} data-profile-menu>
                <button
                    className={styles.avatarButton}
                    onClick={() => setProfileMenuOpen((value) => !value)}
                    aria-label="Open profile menu"
                    aria-expanded={profileMenuOpen}
                    type="button"
                >
                    <svg className={styles.avatarIcon} viewBox="0 0 24 24" aria-hidden="true">
                        <circle cx="12" cy="8.2" r="3.4" />
                        <path d="M4.8 19.2c1.7-3.3 4-5 7.2-5s5.5 1.7 7.2 5" />
                    </svg>
                </button>
                {profileMenuOpen && (
                    <div className={styles.profileMenu}>
                        <div className={styles.profileMenuName}>{player.username}</div>
                        <Link to={paths.profile} className={styles.profileMenuItem} onClick={() => setProfileMenuOpen(false)}>
                            Profile
                        </Link>
                        <Link to={paths.settings} className={styles.profileMenuItem} onClick={() => setProfileMenuOpen(false)}>
                            Settings
                        </Link>
                        <button className={styles.profileMenuItem} onClick={handleLogout} type="button">
                            Logout
                        </button>
                    </div>
                )}
            </div>
        );

    return (
        <header className={styles.header}>
            <button className={styles.hamburger} onClick={() => setOpen(!open)} aria-label="Toggle menu">
                ☰
            </button>
            <nav className={styles.navbar}>
                <div className={`${styles.overlay} ${open ? styles.open : ""}`} onClick={close} />

                <div className={`${styles.sidebar} ${open ? styles.open : ""}`}>
                    <div className={styles.sidebarHeader}>
                        <h2>{websiteInfo.websiteName}</h2>
                        <button id={styles.xButton} onClick={close}>
                            ×
                        </button>
                    </div>
                    {renderLinks(styles.sidebarLink)}
                    {renderAuth(styles.link)}
                </div>

                <div className={styles.linkWrap}>{renderLinks(styles.link)}</div>
                <button type="button" className={styles.themeToggle} onClick={toggleTheme} aria-label="Toggle color theme">
                    {isLight ? "Dark" : "Light"}
                </button>
                <div className={styles.authWrap}>{renderAuth(styles.link)}</div>
            </nav>
        </header>
    );
}
