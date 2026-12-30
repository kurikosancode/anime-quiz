export type Rng = () => number;

const getRandom = <T>(arr: T[], rng: Rng = Math.random): T => {
    return arr[Math.floor(rng() * arr.length)];
};

export function shuffleArray<T>(arr: T[], rng: Rng = Math.random): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/** Deterministic string hash → 32-bit seed. */
export function hashSeed(value: string): number {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
        hash ^= value.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

/** mulberry32 PRNG — seeded, deterministic across clients. */
export function mulberry32(seed: number): Rng {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function seededRng(seedValue: string): Rng {
    return mulberry32(hashSeed(seedValue));
}

export default { getRandom };
