export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;

export const USERNAME_HINT = "3–20 characters: letters, numbers, or underscore.";

export function normalizeUsername(username: string): string {
    return username.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
    return USERNAME_PATTERN.test(username.trim());
}
