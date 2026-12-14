"use client";

import { useCallback } from "react";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";
import { useWorkspaceQuery } from "./use-workspace-query";
import { readWorkspaceFiles } from "@/lib/actions/workspace.actions";
import { isListing, unwrapWorkspace } from "@/lib/cache/workspace-resources";
import { getFileTypesParams } from "@/lib/utils";

export interface SectionFilesOptions {
  type: string;
  searchText: string;
  folderId?: string;
  offset: number;
}

export function useSectionFiles({
  type,
  searchText,
  folderId,
  offset,
}: SectionFilesOptions) {
  const account = useWorkspaceAccount();
  const key = JSON.stringify([
    "section",
    type,
    searchText,
    folderId || "root",
    offset,
  ]);
  const loader = useCallback(
    async () =>
      unwrapWorkspace(
        await readWorkspaceFiles(account, {
          types: getFileTypesParams(type) as FileType[],
          section: type,
          searchText,
          sort: "$createdAt-desc",
          folderId,
          offset,
        }),
      ),
    [account, type, searchText, folderId, offset],
  );
  return useWorkspaceQuery(key, loader, isListing);
}
