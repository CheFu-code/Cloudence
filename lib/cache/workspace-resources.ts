import type { getDashboardData, getFiles } from "@/lib/actions/file.actions";

export type FileListing = Awaited<ReturnType<typeof getFiles>>;
export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

const record = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
function file(value: unknown) {
  return record(value) && typeof value.$id === "string" && typeof value.name === "string"
    && typeof value.url === "string" && typeof value.size === "number" && Number.isFinite(value.size)
    && Array.isArray(value.users) && record(value.owner) && typeof value.$createdAt === "string";
}
export function isListing(value: unknown): value is FileListing {
  return record(value) && typeof value.total === "number" && Array.isArray(value.documents)
    && value.documents.every(file) && Array.isArray(value.folders)
    && value.folders.every((folder) => record(folder) && typeof folder.id === "string" && typeof folder.name === "string" && typeof folder.createdAt === "string")
    && (value.nextOffset === undefined || (Number.isSafeInteger(value.nextOffset) && Number(value.nextOffset) >= 0));
}
export function isDashboard(value: unknown): value is DashboardData {
  return record(value) && Array.isArray(value.recentFiles) && value.recentFiles.every(file)
    && record(value.quota) && typeof value.quota.used === "number" && typeof value.quota.all === "number"
    && ["image", "document", "video", "audio", "other"].every((key) => {
      const category = (value.quota as Record<string, unknown>)[key];
      return record(category) && typeof category.size === "number" && typeof category.latestDate === "string";
    });
}

export function unwrapWorkspace<T>(result: { data?: T; error?: string; status?: number }): T {
  if (result.error || result.data === undefined) {
    throw Object.assign(new Error(result.error || "Unable to load your workspace."), { status: result.status });
  }
  return result.data;
}
