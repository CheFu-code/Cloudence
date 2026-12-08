"use client";

import { useWorkspaceQuery } from "@/hooks/use-workspace-query";
import { readWorkspaceDashboard } from "@/lib/actions/workspace.actions";
import { isDashboard, unwrapWorkspace } from "@/lib/cache/workspace-resources";
import { useCallback } from "react";
import DashboardView from "./DashboardView";
import { useWorkspaceAccount } from "./WorkspaceCacheProvider";

export default function CachedDashboard() {
  const account = useWorkspaceAccount();
  const loader = useCallback(async () => unwrapWorkspace(await readWorkspaceDashboard(account)), [account]);
  const query = useWorkspaceQuery("dashboard", loader, isDashboard);
  return <div className="w-full">
    {query.data && <DashboardView {...query.data} />}
  </div>;
}
