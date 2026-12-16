"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDebounce } from "use-debounce";
import { useContentIndex } from "@/components/ContentIndexProvider";
import { useWorkspaceFeatures } from "@/components/WorkspacePlanProvider";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";
import { searchContent } from "@/lib/ocr/api";
import {
  normalizeSearchText,
  type ContentSearchResponse,
} from "@/lib/ocr/types";

export function useContentSearch(query: string, enabled: boolean) {
  const { contentSearch } = useWorkspaceFeatures();
  const { revision } = useContentIndex();
  const account = useWorkspaceAccount();
  const [debounced] = useDebounce(query, 300);
  const [result, setResult] = useState<
    ContentSearchResponse & { account: string }
  >({
    account,
    results: [],
    nextCursor: null,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pagination, setPagination] = useState<{
    query: string;
    cursor?: string;
  }>({ query: "" });
  const cursor =
    pagination.query === normalizeSearchText(debounced)
      ? pagination.cursor
      : undefined;
  const cache = useRef(
    new Map<string, { until: number; result: ContentSearchResponse }>(),
  );
  const generation = useRef(0);
  useEffect(() => {
    cache.current.clear();
    setPagination({ query: "" });
    setResult({ account, results: [], nextCursor: null });
  }, [account, revision]);
  useEffect(() => {
    setResult({ account, results: [], nextCursor: null });
  }, [account, debounced]);
  useEffect(() => {
    const controller = new AbortController();
    const version = ++generation.current;
    const text = normalizeSearchText(debounced);
    setError("");
    if (!enabled || !contentSearch || text.length < 2) {
      setLoading(false);
      return;
    }
    const key = `${account}:${revision}:${text}:${cursor || ""}`;
    const load = async () => {
      setLoading(true);
      try {
        const cached = cache.current.get(key);
        const response =
          cached && cached.until > Date.now()
            ? cached.result
            : await searchContent(text, cursor, controller.signal);
        if (controller.signal.aborted || version !== generation.current) return;
        if (cache.current.size >= 30)
          cache.current.delete(cache.current.keys().next().value!);
        cache.current.set(key, {
          until: Date.now() + 30_000,
          result: response,
        });
        setResult((previous) => ({
          account,
          results: cursor
            ? [
                ...new Map(
                  [
                    ...(previous.account === account ? previous.results : []),
                    ...response.results,
                  ].map((file) => [file.id, file]),
                ).values(),
              ]
            : response.results,
          nextCursor: response.nextCursor,
        }));
      } catch (error) {
        if (!controller.signal.aborted && version === generation.current) {
          setError(
            error instanceof Error
              ? error.message
              : "Could not search file contents.",
          );
          setResult({ account, results: [], nextCursor: null });
        }
      } finally {
        if (version === generation.current) setLoading(false);
      }
    };
    load();
    return () => controller.abort();
  }, [account, revision, debounced, enabled, contentSearch, cursor, attempt]);
  const retry = useCallback(() => {
    cache.current.clear();
    setAttempt((value) => value + 1);
  }, []);
  return {
    results: result.account === account && contentSearch ? result.results : [],
    nextCursor:
      result.account === account && contentSearch ? result.nextCursor : null,
    loading,
    error,
    retry,
    loadMore: () => {
      if (result.account === account && result.nextCursor && !loading)
        setPagination({
          query: normalizeSearchText(debounced),
          cursor: result.nextCursor,
        });
    },
  };
}
