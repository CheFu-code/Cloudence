import { activeWorkspaceAccount, hydrateWorkspace, loadWorkspace, workspaceSnapshot } from "./browser-workspace";
import { isListing, unwrapWorkspace } from "./workspace-resources";
import { readWorkspaceFiles } from "@/lib/actions/workspace.actions";
import type { getFiles } from "@/lib/actions/file.actions";

export async function cachedFileSearch(input: GetFilesProps, fallback: typeof getFiles) {
  const account = activeWorkspaceAccount();
  if (!account) return fallback(input);
  const key = `search:${JSON.stringify(input)}`;
  hydrateWorkspace(account, key, isListing);
  await loadWorkspace(account, key, async () => unwrapWorkspace(await readWorkspaceFiles(account, input)));
  const snapshot = workspaceSnapshot<Awaited<ReturnType<typeof getFiles>>>(account, key);
  if (!snapshot.data) throw new Error(snapshot.error || "Reconnect to search your files.");
  return snapshot.data;
}

export function navigateWorkspace(href: string, fallback: (href: string) => void) {
  if (typeof window !== "undefined" && activeWorkspaceAccount()) {
    const url = new URL(href, window.location.href);
    if (url.origin === window.location.origin && /^\/(dashboard|documents|images|media|others)$/.test(url.pathname)) {
      window.history.pushState(null, "", `${url.pathname}${url.search}`);
      return;
    }
  }
  fallback(href);
}
