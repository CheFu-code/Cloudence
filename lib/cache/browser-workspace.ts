import {
  clearStored,
  prepareStoredAccount,
  readStored,
  safeMetadata,
  storageKey,
  writeStored,
  updateStored,
  removeStoredQueries,
} from "./workspace-storage";
import { activateImagePreviewCache, clearImagePreviews, invalidateImagePreviews } from "./image-preview-cache";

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
const revisions = new Map<string, number>();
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
  valid?: (value: unknown) => value is T,
  initialData?: T,
): Snapshot<T> {
  // Restore before the client render reads the store, rather than after a skeleton
  // has painted. SSR still uses EMPTY and never reads browser storage.
  if (typeof window !== "undefined" && valid)
    hydrateWorkspace(account, key, valid, initialData, false);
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
  publish = true,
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
  if (publish) notify();
}

export function hydrateWorkspace<T>(
  account: string,
  key: string,
  valid: (value: unknown) => value is T,
  initialData?: T,
  publish = true,
) {
  if (entries.has(storageKey(account, key))) return;
  const stored = readStored(account, key);
  if (stored && valid(stored.data))
    put(account, key, {
      data: stored.data,
      // Restore immediately, then check once in this document (including reload).
      cachedAt: 0,
      refreshing: false,
    }, stored.data, publish);
  else if (initialData !== undefined && valid(initialData))
    put(account, key, {
      data: safeMetadata(initialData),
      cachedAt: Date.now(),
      refreshing: false,
    }, safeMetadata(initialData), publish);
}

export function activateWorkspace(account: string) {
  if (activeAccount && activeAccount !== account) clearBrowserWorkspace();
  activeAccount = account;
  activateImagePreviewCache(account);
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
  revisions.clear();
  clearStored();
  activeAccount = null;
  activateImagePreviewCache(null);
  notify();
  if (broadcast && account) channel?.postMessage({ account, kind: "logout" });
}

export function invalidateBrowserWorkspace(broadcast = true) {
  const account = activeAccount;
  if (!account) return;
  clearImagePreviews();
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
        revision: (entry.snapshot.revision || 0) + 1,
      },
    });
  }
  notify();
  if (broadcast) channel?.postMessage({ account, kind: "invalidate" });
}

/** Invalidate metadata families without discarding unrelated pages or image bytes. */
export function invalidateWorkspaceQueries(prefixes: readonly string[], broadcast = true) {
  const account = activeAccount;
  if (!account || !prefixes.length) return;
  removeStoredQueries(account, prefixes);
  for (const [id, entry] of entries) {
    if (entry.account !== account || !prefixes.some(prefix => entry.key.startsWith(prefix))) continue;
    revisions.set(id, (revisions.get(id) || 0) + 1);
    pending.delete(id);
    forced.delete(id);
    entries.set(id, { ...entry, snapshot: { ...entry.snapshot, cachedAt: 0, refreshing: false,
      error: undefined, revision: (entry.snapshot.revision || 0) + 1 } });
  }
  notify();
  if (broadcast) channel?.postMessage({ account, kind: "invalidate", prefixes });
}

type CommitOptions = {
  /** Exact confirmed updates can stay fresh; uncertain counts/pagination still revalidate. */
  revalidate?: boolean | ((key: string) => boolean);
  invalidatePreviews?: boolean;
  broadcast?: boolean;
  prefixes?: readonly string[];
};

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
  const affected = new Set<string>();
  mutations.set(token, { account, patch, resources });
  const publish = (settled: boolean, revalidate: CommitOptions['revalidate'] = true) => {
    const saving = [...mutations.values()].filter(
      (item) => item.account === account,
    ).length;
    for (const [id, entry] of entries) {
      if (entry.account !== account) continue;
      const data = project(account, entry.key, entry.base);
      const changed = entry.base === undefined || data !== entry.snapshot.data || affected.has(entry.key);
      if (changed) {
        affected.add(entry.key);
        revisions.set(id, (revisions.get(id) || 0) + 1);
        pending.delete(id);
        forced.delete(id);
      }
      entries.set(id, {
        ...entry,
        snapshot: {
          ...entry.snapshot,
          data,
          saving,
          ...(changed ? { refreshing: false, error: undefined } : {}),
          ...(settled && changed && (entry.snapshot.cachedAt === 0 || (typeof revalidate === 'function' ? revalidate(entry.key) : revalidate))
            ? { cachedAt: 0, revision: (entry.snapshot.revision || 0) + 1 } : {}),
        },
      });
    }
    notify();
  };
  publish(false);
  const settle = (commit: boolean, confirmed = patch, options: CommitOptions = {}) => {
    if (!mutations.has(token) || activeAccount !== account) return;
    mutations.delete(token);
    if (commit) {
      if (options.invalidatePreviews !== false) invalidateImagePreviews(resources);
      for (const key of updateStored(account, (key, data) => confirmed(key, data, false))) affected.add(key);
      for (const [id, entry] of entries) {
        if (entry.account === account && entry.base !== undefined)
          entries.set(id, {
            ...entry,
            base: confirmed(entry.key, entry.base, false),
          });
      }
    }
    // Uncertain write failures still reconcile: a lost response may follow a
    // committed write. Only callers with a confirmed no-write result can skip it.
    publish(true, options.revalidate ?? true);
    // Another tab can have destination/search pages this tab has never seen.
    // Revalidate that tab conservatively rather than miss an unseen affected key.
    if (commit && options.broadcast !== false) channel?.postMessage({ account, kind: "invalidate", ...(options.prefixes ? { prefixes: options.prefixes } : {}) });
  };
  return {
    commit: (confirmed?: WorkspacePatch, options?: CommitOptions) => settle(true, confirmed, options),
    rollback: (options?: Pick<CommitOptions, 'revalidate'>) => settle(false, patch, options),
  };
}

export function connectWorkspaceTabs() {
  if (typeof BroadcastChannel === "undefined") return () => {};
  const connection = new BroadcastChannel("cloudence-workspace");
  channel = connection;
  connection.onmessage = ({ data }) => {
    if (data?.account !== activeAccount) return;
    if (data.kind === "invalidate") {
      if (Array.isArray(data.prefixes) && data.prefixes.length <= 32 && data.prefixes.every((prefix: unknown) => typeof prefix === 'string' && prefix.length > 0 && prefix.length <= 256))
        invalidateWorkspaceQueries(data.prefixes, false);
      else invalidateBrowserWorkspace(false);
    }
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
  const revision = revisions.get(id) || 0;
  put(
    account,
    key,
    { ...current, refreshing: true, error: undefined },
    entries.get(id)?.base,
  );
  const request = Promise.resolve()
    .then(loader)
    .then((data) => {
      if (generation(account) !== started || (revisions.get(id) || 0) !== revision) return;
      const cachedAt = Date.now();
      const safe = safeMetadata(data);
      writeStored(account, key, safe, cachedAt);
      put(account, key, { data: safe, cachedAt, refreshing: false });
    })
    .catch((error) => {
      if (generation(account) !== started || (revisions.get(id) || 0) !== revision) return;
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
