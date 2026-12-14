import "server-only";
import { cache } from "react";
import { getTotalSpaceUsed } from "./actions/file.actions";

// Share the signed-in account's plan within this request, never across users.
export const getWorkspaceEntitlement = cache(async () => {
  if (process.env.NODE_ENV === "development") {
    return { plan: "free", expiresAt: null };
  }

  return getTotalSpaceUsed().catch(() => null);
});
