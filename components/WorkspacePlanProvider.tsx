"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { workspaceFeatures, type WorkspaceEntitlement } from "@/lib/plan-features";

const PlanContext = createContext(workspaceFeatures(null));

export function WorkspacePlanProvider({ entitlement, children }: { entitlement: WorkspaceEntitlement; children: ReactNode }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const expiresAt = Date.parse(entitlement?.expiresAt || "");
    if (!Number.isFinite(expiresAt)) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const current = Date.now();
      setNow(current);
      if (expiresAt > current) timer = setTimeout(schedule, Math.min(expiresAt - current + 1, 2_147_483_647));
    };
    schedule();
    return () => clearTimeout(timer);
  }, [entitlement]);
  return <PlanContext.Provider value={workspaceFeatures(entitlement, Math.max(now, Date.now()))}>{children}</PlanContext.Provider>;
}

export function useWorkspaceFeatures() {
  return useContext(PlanContext);
}
