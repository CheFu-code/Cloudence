"use server";

import { getCurrentUser } from "./user.actions";
import { getDashboardData, getFiles, getSharedWithMeFiles, getTotalSpaceUsed } from "./file.actions";
import { getSharedByMe } from "./library.actions";
import type { SharingView } from "@/lib/shared-by-me";

async function read<T>(accountId: string, loader: () => Promise<T>) {
  try {
    const user = await getCurrentUser();
    if (!user || user.$id !== accountId) return { error: "Your account changed. Please sign in again.", status: 401 };
    return { data: await loader() };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unable to load your workspace.",
      status: typeof (error as { status?: unknown })?.status === "number" ? (error as { status: number }).status : 500,
    };
  }
}

export async function readWorkspaceFiles(accountId: string, input: GetFilesProps) {
  return read(accountId, () => getFiles(input, true));
}

export async function readWorkspaceDashboard(accountId: string) {
  return read(accountId, () => getDashboardData(true));
}

export async function readWorkspaceUsage(accountId: string) {
  return read(accountId, () => getTotalSpaceUsed(true));
}

export async function readSharedWithMe(accountId: string, cursor = "", folderCursor = "", folderId = "") {
  return read(accountId, () => getSharedWithMeFiles(cursor, folderCursor, folderId));
}

export async function readSharedByMe(accountId: string, view: SharingView, cursor = "") {
  return read(accountId, () => getSharedByMe(view, cursor));
}
