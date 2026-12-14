"use client";

import { useCallback } from "react";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";
import { readWorkspaceDashboard } from "@/lib/actions/workspace.actions";
import { isDashboard, unwrapWorkspace } from "@/lib/cache/workspace-resources";
import { useWorkspaceQuery } from "./use-workspace-query";

export function useCachedDashboard() {
  const account = useWorkspaceAccount();
  const loader = useCallback(
    async () => unwrapWorkspace(await readWorkspaceDashboard(account)),
    [account],
  );
  return useWorkspaceQuery("dashboard", loader, isDashboard);
}
