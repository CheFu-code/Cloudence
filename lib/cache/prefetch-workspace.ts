import { activeWorkspaceAccount, hydrateWorkspace, loadWorkspace, workspaceSnapshot } from "./browser-workspace";
import { isDashboard, isListing, unwrapWorkspace } from "./workspace-resources";
import { isBookmarks } from "@/lib/bookmarks";
import { isSharedWithMeListing } from "@/lib/shared-with-me";
import { isSharingDashboard } from "@/lib/shared-by-me";
import { getFileTypesParams } from "@/lib/utils";
import { readWorkspaceDashboard, readWorkspaceFiles, readBookmarks, readStarredFiles, readSharedWithMe, readSharedByMe } from "./workspace-reads";
import { isCachedWorkspacePath } from "./workspace-paths";

let running = 0;
const attempted = new Map<string, number>();

function destination(url: URL, account: string) {
  const params = url.searchParams;
  const type = url.pathname.slice(1);
  if (type === "dashboard") return { key: "dashboard", valid: isDashboard, load: () => readWorkspaceDashboard(account) };
  if (type === "pinned-folders") return { key: "bookmarks", valid: isBookmarks, load: () => readBookmarks(account) };
  if (["documents", "images", "media", "others"].includes(type)) {
    const searchText = params.get("query") || "";
    const folderId = params.get("folder") || undefined;
    const value = Number(params.get("offset") || 0);
    const offset = Number.isSafeInteger(value) && value >= 0 ? value : 0;
    return { key: JSON.stringify(["section", type, searchText, folderId || "root", offset]), valid: isListing,
      load: () => readWorkspaceFiles(account, { section: type, types: getFileTypesParams(type) as FileType[], searchText, folderId, offset, sort: "$createdAt-desc" }) };
  }
  if (type === "starred") {
    const input = Number(params.get("offset") || 0);
    const offset = Number.isSafeInteger(input) && input >= 0 && input <= 500 ? input : 0;
    return { key: `starred:${offset}`, valid: isListing, load: () => readStarredFiles(account, offset) };
  }
  const raw = params.get("cursor") || "";
  const cursor = /^[a-zA-Z0-9_-]{1,128}$/.test(raw) ? raw : "";
  if (type === "shared-with-me") {
    const folderCursor = params.get("folderCursor") || "";
    const folderId = params.get("folder") || "";
    return { key: `shared-with-me:${JSON.stringify({ cursor, folderCursor, folderId })}`, valid: isSharedWithMeListing,
      load: () => readSharedWithMe(account, cursor, folderCursor, folderId) };
  }
  const view = params.get("view") === "links" ? "links" : params.get("view") === "folders" ? "folders" : "files";
  return { key: `shared-by-me:${view}:${cursor}`, valid: isSharingDashboard, load: () => readSharedByMe(account, view, cursor) };
}

/** Intent only: never sweep every folder or prefetch whole files. */
export async function prefetchWorkspaceHref(href: string) {
  const account = activeWorkspaceAccount();
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (!account || !navigator.onLine || connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType || "") || running >= 2) return;
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin || url.hash || !isCachedWorkspacePath(url.pathname)) return;
  const target = destination(url, account);
  const valid = (value: unknown): value is NonNullable<unknown> => target.valid(value);
  hydrateWorkspace(account, target.key, valid);
  const snapshot = workspaceSnapshot(account, target.key);
  if (snapshot.refreshing || snapshot.saving || (snapshot.data !== undefined && snapshot.cachedAt > 0)) return;
  const id = `${account}:${target.key}`;
  if (Date.now() - (attempted.get(id) || 0) < 30_000) return;
  attempted.set(id, Date.now());
  if (attempted.size > 100) attempted.delete(attempted.keys().next().value!);
  running++;
  try { await loadWorkspace(account, target.key, async () => unwrapWorkspace<unknown>(await target.load())); }
  finally { running--; }
}
