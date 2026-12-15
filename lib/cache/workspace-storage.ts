const PREFIX = "cloudence.workspace.v1:";
export const MAX_CACHE_AGE = 30 * 24 * 60 * 60_000;
const MAX_ENTRIES = 100;
const ACCOUNT_KEY = "cloudence.workspace.account.v1";

export function storageKey(account: string, key: string) {
  return `${PREFIX}${encodeURIComponent(account)}:${encodeURIComponent(key)}`;
}

function storage() {
  try { return typeof window === "undefined" ? null : window.sessionStorage; }
  catch { return null; }
}

export function readStored(account: string, key: string) {
  try {
    const value = storage()?.getItem(storageKey(account, key));
    if (!value) return null;
    const entry = JSON.parse(value);
    const age = Date.now() - entry.cachedAt;
    if (typeof entry.cachedAt === "number" && age >= 0 && age < MAX_CACHE_AGE) return entry;
    storage()?.removeItem(storageKey(account, key));
  } catch { /* Malformed or disabled storage falls back to the API. */ }
  return null;
}

export function writeStored(account: string, key: string, data: unknown, cachedAt: number) {
  try {
    const store = storage();
    if (!store) return;
    store.setItem(storageKey(account, key), JSON.stringify({ data, cachedAt }));
    const keys = Object.keys(store).filter((item) => item.startsWith(PREFIX));
    keys.sort((a, b) => (JSON.parse(store.getItem(b)!).cachedAt || 0) - (JSON.parse(store.getItem(a)!).cachedAt || 0));
    keys.slice(MAX_ENTRIES).forEach((item) => store.removeItem(item));
  } catch { /* Keep the memory cache when storage is unavailable or full. */ }
}

/** Patch confirmed metadata, including pages evicted from memory. Never save pending overlays. */
export function updateStored(account: string, update: (key: string, data: unknown) => unknown) {
  const changed: string[] = [];
  try {
    const store = storage();
    if (!store) return changed;
    const prefix = `${PREFIX}${encodeURIComponent(account)}:`;
    for (const id of Object.keys(store).filter(id => id.startsWith(prefix))) {
      try {
        const key = decodeURIComponent(id.slice(prefix.length));
        const entry = readStored(account, key);
        if (!entry) continue;
        const data = update(key, entry.data);
        if (data !== entry.data) {
          store.setItem(id, JSON.stringify({ data: safeMetadata(data), cachedAt: entry.cachedAt }));
          changed.push(key);
        }
      } catch { store.removeItem(id); }
    }
  } catch { /* Persistence is optional; memory remains authoritative. */ }
  return changed;
}

export function removeStored(account: string, key: string) {
  try { storage()?.removeItem(storageKey(account, key)); } catch { /* Storage may be disabled. */ }
}

/** Expire selected query families, including pages currently evicted from memory. */
export function removeStoredQueries(account: string, prefixes: readonly string[]) {
  try {
    const store = storage();
    if (!store) return;
    const accountPrefix = `${PREFIX}${encodeURIComponent(account)}:`;
    for (const id of Object.keys(store).filter(id => id.startsWith(accountPrefix))) {
      try {
        const key = decodeURIComponent(id.slice(accountPrefix.length));
        if (prefixes.some(prefix => key.startsWith(prefix))) store.removeItem(id);
      } catch { store.removeItem(id); }
    }
  } catch { /* Memory invalidation still works when storage is disabled. */ }
}

export function clearStored(account?: string) {
  try {
    const store = storage();
    if (!store) return;
    const prefix = account ? `${PREFIX}${encodeURIComponent(account)}:` : PREFIX;
    Object.keys(store).filter((key) => key.startsWith(prefix)).forEach((key) => store.removeItem(key));
    if (!account) store.removeItem(ACCOUNT_KEY);
  } catch { /* Storage may be disabled. */ }
}

export function prepareStoredAccount(account: string) {
  try {
    const previous = storage()?.getItem(ACCOUNT_KEY);
    if (previous && previous !== account) clearStored();
    storage()?.setItem(ACCOUNT_KEY, account);
  } catch { /* In-memory isolation still applies when storage is unavailable. */ }
}

/** Persist metadata only; signed download and preview URLs are never saved. */
export function safeMetadata<T>(data: T): T {
  return JSON.parse(JSON.stringify(data, (key, value) => {
    if (["signedUrl", "downloadUrl", "token", "password"].includes(key)) return undefined;
    if (key === "url" && typeof value === "string") {
      const base = process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.chefu.co.za";
      try {
        const url = new URL(value, base);
        const allowedOrigins = new Set([
          new URL(base).origin,
          "https://files.chefu.co.za",
        ]);
        const validPath = /^\/cloudence\/files\/[A-Za-z0-9_-]+\/content$/.test(url.pathname);
        return url.protocol === "https:" &&
          !url.username &&
          !url.password &&
          allowedOrigins.has(url.origin) &&
          validPath
          ? `${url.origin}${url.pathname}`
          : "";
      } catch { return ""; }
    }
    return value;
  }));
}
