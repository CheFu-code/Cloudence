import "server-only";
import { cache } from "react";
import { getTotalSpaceUsed } from "./actions/file.actions";

// Share the signed-in account's plan within this request, never across users.
export const getWorkspaceEntitlement = cache(async () => getTotalSpaceUsed().catch(() => null));
