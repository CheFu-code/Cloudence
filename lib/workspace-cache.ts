import "server-only";

import { createHash } from "node:crypto";
import { revalidateTag, unstable_cache as unstableCache } from "next/cache";
import { getCurrentUser } from "@/lib/actions/user.actions";

export const WORKSPACE_CACHE_SECONDS = 60;

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

async function accountTag() {
  // Validate the session on every request, including cache hits.
  const user = await getCurrentUser();
  if (!user) throw new Error("Please sign in to continue.");
  return `workspace:${digest(user.$id)}`;
}

export async function cachedWorkspaceRead<T>(
  url: string,
  authHeaders: Record<string, string>,
  load: () => Promise<T>,
): Promise<T> {
  const tag = await accountTag();
  // Resolve cookies/headers before entering the cache. Never share entries
  // between sessions, even when they belong to the same account.
  const session = digest(authHeaders.Cookie || "");
  return unstableCache(load, ["workspace-v1", tag, session, url], {
    revalidate: WORKSPACE_CACHE_SECONDS,
    tags: [tag],
  })();
}

export async function invalidateWorkspaceCache() {
  // Invalidate every session for this account after a successful mutation.
  revalidateTag(await accountTag());
}
