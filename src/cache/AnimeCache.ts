interface CacheEntry<T> {
    data: T;
    timestamp: number;
}

/** Tiny in-memory TTL cache (1 hour). Not persisted across reloads. */
class AnimeCache {
    private static cache = new Map<string, CacheEntry<unknown>>();
    private static readonly TTL_MS = 1000 * 60 * 60;

    static get<T>(key: string): T | null {
        const entry = this.cache.get(key);
        if (!entry) return null;
        if (Date.now() - entry.timestamp > this.TTL_MS) {
            this.cache.delete(key);
            return null;
        }
        return entry.data as T;
    }

    static set<T>(key: string, data: T): void {
        this.cache.set(key, { data, timestamp: Date.now() });
    }
}

export default AnimeCache;
