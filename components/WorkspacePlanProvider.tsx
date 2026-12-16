"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  workspaceFeatures,
  type WorkspaceEntitlement,
} from "@/lib/plan-features";

const PlanContext = createContext(workspaceFeatures(null));

export function WorkspacePlanProvider({
  entitlement,
  initialNow,
  children,
}: {
  entitlement: WorkspaceEntitlement;
  initialNow: number;
  children: ReactNode;
}) {
  // Use the same entitlement timestamp for server HTML and the first client render.
  const [now, setNow] = useState(initialNow);
  const features = useMemo(
    () => workspaceFeatures(entitlement, now),
    [entitlement, now],
  );
  useEffect(() => {
    const expiresAt = Date.parse(entitlement?.expiresAt || "");
    if (!Number.isFinite(expiresAt)) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const current = Date.now();
      if (expiresAt <= current) setNow(current);
      else
        timer = setTimeout(
          schedule,
          Math.min(expiresAt - current + 1, 2_147_483_647),
        );
    };
    schedule();
    return () => clearTimeout(timer);
  }, [entitlement]);
  return (
    <PlanContext.Provider value={features}>{children}</PlanContext.Provider>
  );
}

export function useWorkspaceFeatures() {
  return useContext(PlanContext);
}
