"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getFiles } from "@/lib/actions/file.actions";
import { useDebounce } from "use-debounce";
import {
  cachedFileSearch,
  navigateWorkspace,
} from "@/lib/cache/client-resources";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";

export function useFileSearch(enabled = true) {
  const account = useWorkspaceAccount();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("query") || "";
  const [query, setQuery] = useState(searchQuery);
  const [result, setResult] = useState<{
    account: string;
    files: CloudenceFile[];
  }>({ account, files: [] });
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const [debouncedQuery] = useDebounce(query, 300);
  const results = result.account === account ? result.files : [];

  useEffect(() => {
    let isCurrent = true;
    const setResults = (files: CloudenceFile[]) =>
      setResult({ account, files });
    const fetchFiles = async () => {
      if (!enabled || debouncedQuery.trim().length === 0) {
        setResults([]);
        setOpen(false);
        setLoading(false);
        setError(false);
        return;
      }

      setLoading(true);
      setError(false);
      try {
        const files = await cachedFileSearch(
          {
            types: [],
            searchText: debouncedQuery,
            limit: 8,
          },
          getFiles,
        );
        if (isCurrent) {
          setResults(files.documents);
          setOpen(true);
        }
      } catch {
        if (isCurrent) {
          setResults([]);
          setOpen(true);
          setError(true);
        }
      } finally {
        if (isCurrent) setLoading(false);
      }
    };

    fetchFiles();
    return () => {
      isCurrent = false;
    };
  }, [account, debouncedQuery, path, enabled]);

  // URL-only filters and sort changes must not refetch the same search results.
  useEffect(() => {
    if (debouncedQuery.trim().length === 0 && searchParams.has("query")) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("query");
      params.delete("offset");
      const remaining = params.toString();
      navigateWorkspace(remaining ? `${path}?${remaining}` : path, router.push);
    }
  }, [debouncedQuery, path, router, searchParams]);

  useEffect(() => {
    setQuery(searchQuery);
  }, [searchQuery]);

  const handleClickItem = (file: CloudenceFile) => {
    setOpen(false);
    setResult({ account, files: [] });

    const routeType =
      file.type === "video" || file.type === "audio"
        ? "media"
        : `${file.type}s`;
    navigateWorkspace(
      `/${routeType}?query=${encodeURIComponent(query)}`,
      router.push,
    );
  };

  const searching =
    enabled && query.trim().length > 0 && (debouncedQuery !== query || loading);

  return {
    query,
    setQuery,
    results,
    open,
    loading: searching,
    error,
    handleClickItem,
  };
}
