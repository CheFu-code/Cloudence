"use client";

import { useCallback, useMemo, useState } from "react";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";
import { readWorkspaceFiles } from "@/lib/actions/workspace.actions";
import { isListing, unwrapWorkspace } from "@/lib/cache/workspace-resources";
import { useWorkspaceQuery } from "./use-workspace-query";

export function useSharedAccess(initialFiles: CloudenceFile[]) {
  const account = useWorkspaceAccount();
  const initial = useMemo(
    () => ({
      documents: initialFiles,
      total: initialFiles.length,
      folders: [],
      nextOffset: undefined,
    }),
    [initialFiles],
  );
  const loader = useCallback(async () => {
    const listing = unwrapWorkspace(
      await readWorkspaceFiles(account, { types: [], limit: 100 }),
    );
    const documents = listing.documents.filter(
      (file) => file.isOwner && file.users.length > 0,
    );
    return { ...listing, documents, total: documents.length };
  }, [account]);
  const workspace = useWorkspaceQuery(
    "shared-access",
    loader,
    isListing,
    initial,
  );
  const files = workspace.data?.documents || initialFiles;
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return files.filter((file) =>
      `${file.name} ${file.users.join(" ")}`.toLowerCase().includes(needle),
    );
  }, [files, query]);
  const collaborators = useMemo(
    () => new Set(files.flatMap((file) => file.users)).size,
    [files],
  );
  return {
    files,
    query,
    setQuery,
    filtered,
    collaborators,
    showLimitNotice: files.length === 100,
  };
}
