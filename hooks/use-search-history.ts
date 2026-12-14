"use client";

import { useCallback, useEffect, useState } from "react";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";

const HISTORY_LIMIT = 10;
const HISTORY_KEY = "cloudence.search-history.v1:";

function historyKey(account: string) {
  return `${HISTORY_KEY}${encodeURIComponent(account)}`;
}

export function normalizeSearchHistory(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const history: string[] = [];

  for (const item of value) {
    if (typeof item !== "string") continue;
    const query = item.trim();
    const normalized = query.toLocaleLowerCase();
    if (!query || seen.has(normalized)) continue;
    seen.add(normalized);
    history.push(query);
    if (history.length === HISTORY_LIMIT) break;
  }

  return history;
}

export function addSearchToHistory(history: string[], query: string) {
  return normalizeSearchHistory([query, ...history]);
}

export function useSearchHistory() {
  const account = useWorkspaceAccount();
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    setHistory([]);
    if (!account) return;

    try {
      const saved = window.localStorage.getItem(historyKey(account));
      setHistory(saved ? normalizeSearchHistory(JSON.parse(saved)) : []);
    } catch {
      setHistory([]);
    }
  }, [account]);

  const updateHistory = useCallback((next: string[]) => {
    setHistory(next);
    if (!account) return;

    try {
      window.localStorage.setItem(historyKey(account), JSON.stringify(next));
    } catch {
      // Keep the current session usable when browser storage is unavailable.
    }
  }, [account]);

  const saveSearch = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    updateHistory(addSearchToHistory(history, trimmed));
  }, [history, updateHistory]);

  const removeSearch = useCallback((query: string) => {
    updateHistory(history.filter((item) => item !== query));
  }, [history, updateHistory]);

  const clearHistory = useCallback(() => updateHistory([]), [updateHistory]);

  return { history, saveSearch, removeSearch, clearHistory };
}
