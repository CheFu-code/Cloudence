"use client";

import { useCallback } from "react";
import { readWorkspaceDashboard } from "@/lib/actions/workspace.actions";
import { isDashboard, unwrapWorkspace } from "@/lib/cache/workspace-resources";
import { useWorkspaceQuery } from "@/hooks/use-workspace-query";
import { useWorkspaceAccount } from "./WorkspaceCacheProvider";
import { WorkspaceQueryStatus } from "./WorkspaceQueryStatus";
import DashboardView from "./DashboardView";

export default function CachedDashboard() {
  const account = useWorkspaceAccount();
  const loader = useCallback(async () => unwrapWorkspace(await readWorkspaceDashboard(account)), [account]);
  const query = useWorkspaceQuery("dashboard", loader, isDashboard);
  return <div className="w-full">
    <WorkspaceQueryStatus {...query} hasData={Boolean(query.data)} />
    {query.data && <DashboardView {...query.data} />}
  </div>;
}
