"use client";

import { useCachedDashboard } from "@/hooks/use-cached-dashboard";
import DashboardView from "./DashboardView";
import { WorkspaceSkeleton } from "./WorkspaceSkeleton";

export default function CachedDashboard() {
  const query = useCachedDashboard();
  return (
    <div className="w-full">
      {!query.data && !query.error && <WorkspaceSkeleton />}
      {query.data && <DashboardView {...query.data} />}
    </div>
  );
}
