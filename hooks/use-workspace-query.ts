"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";
import {
  emptyWorkspaceSnapshot,
  hydrateWorkspace,
  loadWorkspace,
  subscribeWorkspace,
  workspaceSnapshot,
} from "@/lib/cache/browser-workspace";

export function useWorkspaceQuery<T>(
  key: string,
  loader: () => Promise<T>,
  valid: (value: unknown) => value is T,
  initialData?: T,
) {
  const account = useWorkspaceAccount();
  const getSnapshot = useCallback(
    () => workspaceSnapshot<T>(account, key, valid, initialData),
    [account, key, valid, initialData],
  );
  const snapshot = useSyncExternalStore(
    subscribeWorkspace,
    getSnapshot,
    emptyWorkspaceSnapshot,
  );
  const [offline, setOffline] = useState(false);
  const refresh = useCallback(
    (force = true) => loadWorkspace(account, key, loader, force),
    [account, key, loader],
  );

  useEffect(() => {
    if (!account) return;
    hydrateWorkspace(account, key, valid, initialData);
    refresh(false).catch(() => undefined);
  }, [
    account,
    key,
    refresh,
    valid,
    initialData,
    snapshot.cachedAt,
    snapshot.revision,
  ]);

  useEffect(() => {
    const network = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine) refresh(false).catch(() => undefined);
    };
    network();
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    return () => {
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
    };
  }, [refresh]);

  return {
    ...snapshot,
    data: snapshot.data as T | undefined,
    offline,
    refresh: () => refresh(true),
  };
}
