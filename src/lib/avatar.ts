/** Avatar gradient themes, stored on the user profile as a key. */
export const AVATAR_THEMES: Record<string, { label: string; gradient: string }> = {
    violet: { label: "Violet", gradient: "linear-gradient(135deg, #7c3aed, #9333a6)" },
    sunset: { label: "Sunset", gradient: "linear-gradient(135deg, #f59e0b, #d4546d)" },
    ocean: { label: "Ocean", gradient: "linear-gradient(135deg, #2563eb, #2e9da6)" },
    forest: { label: "Forest", gradient: "linear-gradient(135deg, #16a34a, #65a30d)" },
    mono: { label: "Mono", gradient: "linear-gradient(135deg, #52525b, #27272a)" },
};

export const DEFAULT_AVATAR_THEME = "violet";

export function avatarThemeStyle(theme: string | undefined): { background: string } {
    const found = AVATAR_THEMES[theme ?? DEFAULT_AVATAR_THEME];
    return { background: found?.gradient ?? AVATAR_THEMES[DEFAULT_AVATAR_THEME].gradient };
}
