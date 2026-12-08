import { clearStored, prepareStoredAccount, readStored, safeMetadata, storageKey, writeStored } from "./workspace-storage";

export const FRESH_MS = 60_000;
export type Snapshot<T = unknown> = { data?: T; cachedAt: number; refreshing: boolean; error?: string; revision?: number };
type Entry = { account: string; key: string; snapshot: Snapshot };
const entries = new Map<string, Entry>();
const pending = new Map<string, Promise<void>>();
const forced = new Map<string, Promise<void>>();
const generations = new Map<string, number>();
const listeners = new Set<() => void>();
const EMPTY: Snapshot = { cachedAt: 0, refreshing: false };
let activeAccount: string | null = null;
let channel: BroadcastChannel | null = null;
export const activeWorkspaceAccount = () => activeAccount;

const generation = (account: string) => generations.get(account) || 0;
const notify = () => listeners.forEach((listener) => listener());
export const subscribeWorkspace = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export function workspaceSnapshot<T>(account: string, key: string): Snapshot<T> {
  return (entries.get(storageKey(account, key))?.snapshot || EMPTY) as Snapshot<T>;
}
export const emptyWorkspaceSnapshot = () => EMPTY;

function put(account: string, key: string, snapshot: Snapshot) {
  const id = storageKey(account, key);
  entries.delete(id);
  entries.set(id, { account, key, snapshot });
  if (entries.size > 100) entries.delete(entries.keys().next().value!);
  notify();
}

export function hydrateWorkspace<T>(account: string, key: string, valid: (value: unknown) => value is T) {
  if (entries.has(storageKey(account, key))) return;
  const stored = readStored(account, key);
  if (stored && valid(stored.data)) put(account, key, { data: stored.data, cachedAt: stored.cachedAt, refreshing: false });
}

export function activateWorkspace(account: string) {
  if (activeAccount && activeAccount !== account) clearBrowserWorkspace();
  activeAccount = account;
  prepareStoredAccount(account);
}

export function clearBrowserWorkspace(broadcast = true) {
  const account = activeAccount;
  for (const value of new Set([...([...entries.values()].map((entry) => entry.account)), ...(account ? [account] : [])])) {
    generations.set(value, generation(value) + 1);
  }
  entries.clear();
  pending.clear();
  forced.clear();
  clearStored();
  activeAccount = null;
  notify();
  if (broadcast && account) channel?.postMessage({ account, kind: "logout" });
}

export function invalidateBrowserWorkspace(broadcast = true) {
  const account = activeAccount;
  if (!account) return;
  generations.set(account, generation(account) + 1);
  clearStored(account);
  for (const [id, entry] of entries) {
    if (entry.account !== account) continue;
    pending.delete(id);
    forced.delete(id);
    entries.set(id, { ...entry, snapshot: { ...entry.snapshot, cachedAt: 0, refreshing: false, error: undefined, revision: generation(account) } });
  }
  notify();
  if (broadcast) channel?.postMessage({ account, kind: "invalidate" });
}

export function connectWorkspaceTabs() {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const connection = new BroadcastChannel("cloudence-workspace");
  channel = connection;
  connection.onmessage = ({ data }) => {
    if (data?.account !== activeAccount) return;
    if (data.kind === "invalidate") invalidateBrowserWorkspace(false);
    if (data.kind === "logout") {
      clearBrowserWorkspace(false);
      window.location.assign("/sign-in");
    }
  };
  return () => { connection.close(); if (channel === connection) channel = null; };
}

export function loadWorkspace<T>(account: string, key: string, loader: () => Promise<T>, force = false): Promise<void> {
  if (activeAccount !== account) return Promise.resolve();
  if (typeof navigator !== "undefined" && !navigator.onLine) return Promise.resolve();
  const id = storageKey(account, key);
  const current = workspaceSnapshot<T>(account, key);
  const age = Date.now() - current.cachedAt;
  if (!force && current.data !== undefined && age >= 0 && age < FRESH_MS) return Promise.resolve();
  const running = pending.get(id);
  if (running) {
    if (!force) return running;
    const queued = forced.get(id);
    if (queued) return queued;
    const next = running.then(() => loadWorkspace(account, key, loader, true)).finally(() => {
      if (forced.get(id) === next) forced.delete(id);
    });
    forced.set(id, next);
    return next;
  }
  const started = generation(account);
  put(account, key, { ...current, refreshing: true, error: undefined });
  const request = Promise.resolve().then(loader).then((data) => {
    if (generation(account) !== started) return;
    const cachedAt = Date.now();
    const safe = safeMetadata(data);
    writeStored(account, key, safe, cachedAt);
    put(account, key, { data: safe, cachedAt, refreshing: false });
  }).catch((error) => {
    if (generation(account) !== started) return;
    const status = error?.status;
    if (status === 401) {
      clearBrowserWorkspace();
      window.location.assign("/sign-in");
      return;
    }
    if (status === 403 || status === 404) clearStored(account);
    put(account, key, {
      ...(status === 403 || status === 404 ? EMPTY : workspaceSnapshot(account, key)),
      refreshing: false, error: error instanceof Error ? error.message : "Unable to refresh. Please try again.",
    });
  }).finally(() => { if (pending.get(id) === request) pending.delete(id); });
  pending.set(id, request);
  return request;
}
