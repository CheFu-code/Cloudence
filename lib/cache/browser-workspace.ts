import {
  clearStored,
  prepareStoredAccount,
  readStored,
  safeMetadata,
  storageKey,
  writeStored,
} from "./workspace-storage";

export type Snapshot<T = unknown> = {
  data?: T;
  cachedAt: number;
  refreshing: boolean;
  error?: string;
  revision?: number;
  saving?: number;
};
type Entry = {
  account: string;
  key: string;
  snapshot: Snapshot;
  base: unknown;
};
export type WorkspacePatch = (
  key: string,
  data: unknown,
  pending: boolean,
) => unknown;
const mutations = new Map<
  symbol,
  { account: string; patch: WorkspacePatch; resources: string[] }
>();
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
  return () => {
    listeners.delete(listener);
  };
};
export function workspaceSnapshot<T>(
  account: string,
  key: string,
): Snapshot<T> {
  return (entries.get(storageKey(account, key))?.snapshot ||
    EMPTY) as Snapshot<T>;
}
export const emptyWorkspaceSnapshot = () => EMPTY;

function project(account: string, key: string, base: unknown) {
  let data = base;
  for (const mutation of mutations.values()) {
    if (mutation.account === account && data !== undefined)
      data = mutation.patch(key, data, true);
  }
  return data;
}

function put(
  account: string,
  key: string,
  snapshot: Snapshot,
  base: unknown = snapshot.data,
) {
  const id = storageKey(account, key);
  entries.delete(id);
  const saving = [...mutations.values()].filter(
    (item) => item.account === account,
  ).length;
  entries.set(id, {
    account,
    key,
    base,
    snapshot: { ...snapshot, data: project(account, key, base), saving },
  });
  if (entries.size > 100) entries.delete(entries.keys().next().value!);
  notify();
}

export function hydrateWorkspace<T>(
  account: string,
  key: string,
  valid: (value: unknown) => value is T,
  initialData?: T,
) {
  if (entries.has(storageKey(account, key))) return;
  const stored = readStored(account, key);
  if (stored && valid(stored.data))
    put(account, key, {
      data: stored.data,
      // Restore immediately, then check once in this document (including reload).
      cachedAt: 0,
      refreshing: false,
    });
  else if (initialData !== undefined && valid(initialData))
    put(account, key, {
      data: safeMetadata(initialData),
      cachedAt: Date.now(),
      refreshing: false,
    });
}

export function activateWorkspace(account: string) {
  if (activeAccount && activeAccount !== account) clearBrowserWorkspace();
  activeAccount = account;
  prepareStoredAccount(account);
}

export function clearBrowserWorkspace(broadcast = true) {
  const account = activeAccount;
  for (const value of new Set([
    ...[...entries.values()].map((entry) => entry.account),
    ...(account ? [account] : []),
  ])) {
    generations.set(value, generation(value) + 1);
  }
  entries.clear();
  mutations.clear();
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
    entries.set(id, {
      ...entry,
      snapshot: {
        ...entry.snapshot,
        cachedAt: 0,
        refreshing: false,
        error: undefined,
        revision: generation(account),
      },
    });
  }
  notify();
  if (broadcast) channel?.postMessage({ account, kind: "invalidate" });
}

/** Pending edits are layers over confirmed data. Rollback removes only its layer. */
export function beginWorkspaceMutation(
  patch: WorkspacePatch,
  resources: string[],
) {
  const account = activeAccount;
  if (
    !account ||
    [...mutations.values()].some(
      (item) =>
        item.account === account &&
        item.resources.some((key) => resources.includes(key)),
    )
  )
    return null;
  const token = Symbol("workspace mutation");
  mutations.set(token, { account, patch, resources });
  const publish = (settled: boolean) => {
    generations.set(account, generation(account) + 1);
    clearStored(account);
    const saving = [...mutations.values()].filter(
      (item) => item.account === account,
    ).length;
    for (const [id, entry] of entries) {
      if (entry.account !== account) continue;
      pending.delete(id);
      forced.delete(id);
      entries.set(id, {
        ...entry,
        snapshot: {
          ...entry.snapshot,
          data: project(account, entry.key, entry.base),
          saving,
          refreshing: false,
          error: undefined,
          ...(settled ? { cachedAt: 0, revision: generation(account) } : {}),
        },
      });
    }
    notify();
  };
  publish(false);
  const settle = (commit: boolean, confirmed = patch) => {
    if (!mutations.has(token) || activeAccount !== account) return;
    mutations.delete(token);
    if (commit) {
      for (const [id, entry] of entries) {
        if (entry.account === account && entry.base !== undefined)
          entries.set(id, {
            ...entry,
            base: confirmed(entry.key, entry.base, false),
          });
      }
    }
    publish(true);
    if (commit) channel?.postMessage({ account, kind: "invalidate" });
  };
  return {
    commit: (confirmed?: WorkspacePatch) => settle(true, confirmed),
    rollback: () => settle(false),
  };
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
  return () => {
    connection.close();
    if (channel === connection) channel = null;
  };
}

export function loadWorkspace<T>(
  account: string,
  key: string,
  loader: () => Promise<T>,
  force = false,
): Promise<void> {
  if (activeAccount !== account) return Promise.resolve();
  if (typeof navigator !== "undefined" && !navigator.onLine)
    return Promise.resolve();
  const id = storageKey(account, key);
  const current = workspaceSnapshot<T>(account, key);
  // Navigation reuses confirmed data until a mutation, cross-tab invalidation,
  // explicit refresh or full page reload asks for new data. No polling.
  if (!force && !current.error && current.data !== undefined && current.cachedAt > 0)
    return Promise.resolve();
  const running = pending.get(id);
  if (running) {
    if (!force) return running;
    const queued = forced.get(id);
    if (queued) return queued;
    const next = running
      .then(() => loadWorkspace(account, key, loader, true))
      .finally(() => {
        if (forced.get(id) === next) forced.delete(id);
      });
    forced.set(id, next);
    return next;
  }
  const started = generation(account);
  put(
    account,
    key,
    { ...current, refreshing: true, error: undefined },
    entries.get(id)?.base,
  );
  const request = Promise.resolve()
    .then(loader)
    .then((data) => {
      if (generation(account) !== started) return;
      const cachedAt = Date.now();
      const safe = safeMetadata(data);
      writeStored(account, key, safe, cachedAt);
      put(account, key, { data: safe, cachedAt, refreshing: false });
    })
    .catch((error) => {
      if (generation(account) !== started) return;
      const status = error?.status;
      if (status === 401) {
        clearBrowserWorkspace();
        window.location.assign("/sign-in");
        return;
      }
      if (status === 403 || status === 404) clearStored(account);
      put(
        account,
        key,
        {
          ...(status === 403 || status === 404
            ? EMPTY
            : workspaceSnapshot(account, key)),
          refreshing: false,
          error:
            error instanceof Error
              ? error.message
              : "Unable to refresh. Please try again.",
        },
        status === 403 || status === 404 ? undefined : entries.get(id)?.base,
      );
    })
    .finally(() => {
      if (pending.get(id) === request) pending.delete(id);
    });
  pending.set(id, request);
  return request;
}
