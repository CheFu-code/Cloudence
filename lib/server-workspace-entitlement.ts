import "server-only";
import { cache } from "react";
import { getTotalSpaceUsed } from "./actions/file.actions";

// Share the signed-in account's plan within this request, never across users.
export const getWorkspaceEntitlement = cache(async () => {
  if (process.env.NODE_ENV === "development") {
    return { plan: "free", expiresAt: null };
  }

  try {
    const usage = await getTotalSpaceUsed();
    // The client needs feature gates, not the account's full storage report.
    return { plan: usage.plan, expiresAt: usage.expiresAt };
  } catch {
    return null;
  }
});
