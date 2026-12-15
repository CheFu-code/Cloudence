import { activeWorkspaceAccount, hydrateWorkspace, loadWorkspace, workspaceSnapshot } from "./browser-workspace";
import { isListing, unwrapWorkspace } from "./workspace-resources";
import { readWorkspaceFiles } from "./workspace-reads";
import type { getFiles } from "@/lib/actions/file.actions";
import { isCachedWorkspacePath } from "./workspace-paths";

export async function cachedFileSearch(input: GetFilesProps, fallback: typeof getFiles) {
  const account = activeWorkspaceAccount();
  if (!account) return fallback(input);
  const key = `search:${JSON.stringify(input)}`;
  hydrateWorkspace(account, key, isListing);
  const request = loadWorkspace(account, key, async () => unwrapWorkspace(await readWorkspaceFiles(account, input)));
  // Restored search matches are useful immediately; refresh them without holding
  // the dropdown behind the network response.
  if (workspaceSnapshot(account, key).data === undefined) await request;
  else request.catch(() => undefined);
  const snapshot = workspaceSnapshot<Awaited<ReturnType<typeof getFiles>>>(account, key);
  if (!snapshot.data) throw new Error(snapshot.error || "Reconnect to search your files.");
  return snapshot.data;
}

export function navigateWorkspace(href: string, fallback: (href: string) => void) {
  if (typeof window !== "undefined" && activeWorkspaceAccount()) {
    const url = new URL(href, window.location.href);
    if (url.origin === window.location.origin && isCachedWorkspacePath(url.pathname) && !url.hash) {
      window.history.pushState(null, "", `${url.pathname}${url.search}`);
      return;
    }
  }
  fallback(href);
}
