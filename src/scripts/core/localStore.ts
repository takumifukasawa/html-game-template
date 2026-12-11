/**
 * Namespaced key/value persistence on localStorage.
 *
 * Every access is guarded: Safari private mode, blocked storage, quota errors
 * etc. can throw, in which case reads return the fallback and writes are
 * silently skipped (the value just won't persist).
 *
 *   const store = createLocalStore(GameConfig.save.namespace);
 *   const best = getStoredNumber(store, "best", 0);
 *   setStoredNumber(store, "best", best + 1);
 */
export type LocalStore = {
    readonly prefix: string;
};

export const createLocalStore = (namespace: string): LocalStore => ({prefix: `${namespace}:`});

const getRaw = (store: LocalStore, key: string): string | null => {
    try {
        return window.localStorage.getItem(store.prefix + key);
    } catch {
        return null;
    }
};

const setRaw = (store: LocalStore, key: string, value: string): void => {
    try {
        window.localStorage.setItem(store.prefix + key, value);
    } catch {
        // Storage unavailable: silently skip.
    }
};

export const getStoredString = (store: LocalStore, key: string, fallback = ""): string => {
    const raw = getRaw(store, key);
    return raw === null ? fallback : raw;
};

export const setStoredString = (store: LocalStore, key: string, value: string): void => {
    setRaw(store, key, value);
};

export const getStoredNumber = (store: LocalStore, key: string, fallback = 0): number => {
    const raw = getRaw(store, key);
    if (raw === null) {
        return fallback;
    }
    const value = Number(raw);
    return Number.isFinite(value) ? value : fallback;
};

export const setStoredNumber = (store: LocalStore, key: string, value: number): void => {
    setRaw(store, key, String(value));
};

export const getStoredJSON = <T>(store: LocalStore, key: string, fallback: T): T => {
    const raw = getRaw(store, key);
    if (raw === null) {
        return fallback;
    }
    try {
        return JSON.parse(raw) as T;
    } catch {
        return fallback;
    }
};

export const setStoredJSON = (store: LocalStore, key: string, value: unknown): void => {
    setRaw(store, key, JSON.stringify(value));
};

export const removeStored = (store: LocalStore, key: string): void => {
    try {
        window.localStorage.removeItem(store.prefix + key);
    } catch {
        // Storage unavailable: nothing to remove.
    }
};
