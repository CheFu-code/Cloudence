import type * as Workspace from "@/lib/actions/workspace.actions";
import type * as Bookmarks from "@/lib/actions/bookmark.actions";
import type { SharingView } from "@/lib/shared-by-me";

// Reads use GET rather than the client's serialized Server Action queue. Session
// cookies remain HttpOnly; the route reuses the existing authenticated readers.
async function read<T>(account: string, resource: string, params: Record<string, string> = {}): Promise<T> {
  const query = new URLSearchParams({ account, resource, ...params });
  const response = await fetch(`/api/workspace?${query}`, { credentials: "same-origin", cache: "no-store" });
  const result = await response.json().catch(() => null);
  if (!result || !response.ok) return {
    error: result?.error || "Unable to load your workspace. Please try again.", status: response.status || 500,
  } as T;
  return result as T;
}

export const readWorkspaceFiles = (account: string, input: GetFilesProps) =>
  read<Awaited<ReturnType<typeof Workspace.readWorkspaceFiles>>>(account, "files", { input: JSON.stringify(input) });
export const readWorkspaceDashboard = (account: string) =>
  read<Awaited<ReturnType<typeof Workspace.readWorkspaceDashboard>>>(account, "dashboard");
export const readBookmarks = (account: string) =>
  read<Awaited<ReturnType<typeof Bookmarks.readBookmarks>>>(account, "bookmarks");
export const readStarredFiles = (account: string, offset = 0) =>
  read<Awaited<ReturnType<typeof Bookmarks.readStarredFiles>>>(account, "starred", { offset: String(offset) });
export const readSharedWithMe = (account: string, cursor = "", folderCursor = "", folderId = "") =>
  read<Awaited<ReturnType<typeof Workspace.readSharedWithMe>>>(account, "shared-with-me", { cursor, folderCursor, folderId });
export const readSharedByMe = (account: string, view: SharingView, cursor = "") =>
  read<Awaited<ReturnType<typeof Workspace.readSharedByMe>>>(account, "shared-by-me", { view, cursor });
