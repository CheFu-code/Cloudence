"use server";

import { sessionHeaders } from "@/lib/session-headers";
import { normalizeFile } from "@/lib/cloudence-file";
import { invalidateWorkspaceCache } from "@/lib/workspace-cache";
import type { SharingDashboard, SharingView } from "@/lib/shared-by-me";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.chefu.co.za";

export type RetainedFile = {
  id: string;
  name: string;
  size: number;
  createdAt?: string;
  deletedAt?: string;
  purgeAfter?: string;
  canRestore?: boolean;
};

export type ProtectedLink = {
  id: string;
  createdAt: string;
  expiresAt: string;
  downloads: number;
  maxDownloads: number;
  revoked: boolean;
};

export type StorageInsights = {
  scannedAt: string;
  truncated: boolean;
  stale?: boolean;
  activeBytes: number;
  trashBytes: number;
  versionBytes: number;
  recentUploadBytes: number;
  categories: { type: string; bytes: number; count: number }[];
  largestFiles: { id: string; name: string; size: number }[];
  suggestions: string[];
};

export type StorageHealthCategory = {
  count: number;
  bytes: number;
  items: {
    file: CloudenceFile;
    reason: string;
    keepName?: string;
  }[];
};

export type StorageHealthReport = {
  scannedAt: string;
  scannedFiles: number;
  truncated: boolean;
  reviewedBytes: number;
  duplicateBytes: number;
  unhashedFiles: number;
  categories: Record<
    "duplicates" | "versions" | "largeMedia" | "olderFiles",
    StorageHealthCategory
  >;
};

export type NotificationPreferences = {
  quotaAlertsEnabled: boolean;
  collaboratorActivityEnabled: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const authHeaders = await sessionHeaders();
  const response = await fetch(
    `${API_BASE_URL.replace(/\/$/, "")}${path}`,
    {
      ...init,
      cache: "no-store",
      headers: {
        ...authHeaders,
        "Content-Type": "application/json",
        ...(init.headers || {}),
      },
    },
  );
  const text = await response.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const message = isRecord(data) ? data.message || data.error : null;
    throw Object.assign(
      new Error(
        typeof message === "string"
          ? message
          : "Cloudence request failed. Please try again.",
      ),
      { status: response.status },
    );
  }
  if (init.method && init.method !== "GET") await invalidateWorkspaceCache();
  return data as T;
}

function parseStorageHealth(value: unknown): StorageHealthReport {
  if (
    !isRecord(value) ||
    !isRecord(value.categories) ||
    typeof value.scannedAt !== "string" ||
    !Number.isFinite(Date.parse(value.scannedAt)) ||
    typeof value.truncated !== "boolean"
  ) {
    throw new Error("The storage health response is invalid.");
  }

  const categories = {} as StorageHealthReport["categories"];
  for (const key of ["duplicates", "versions", "largeMedia", "olderFiles"] as const) {
    const category = value.categories[key];
    if (
      !isRecord(category) ||
      !Array.isArray(category.items) ||
      typeof category.count !== "number" ||
      !Number.isSafeInteger(category.count) ||
      category.count < 0 ||
      typeof category.bytes !== "number" ||
      !Number.isSafeInteger(category.bytes) ||
      category.bytes < 0
    ) {
      throw new Error("The storage health response contains an invalid category.");
    }
    categories[key] = {
      count: category.count,
      bytes: category.bytes,
      items: category.items.map((entry) => {
        if (!isRecord(entry) || !isRecord(entry.file) || typeof entry.reason !== "string") {
          throw new Error("The storage health response contains an invalid file.");
        }
        const file = normalizeFile(entry.file);
        file.isOwner = true;
        return {
          file,
          reason: entry.reason,
          ...(typeof entry.keepName === "string" ? { keepName: entry.keepName } : {}),
        };
      }),
    };
  }

  const totals = [
    value.scannedFiles,
    value.reviewedBytes,
    value.duplicateBytes,
    value.unhashedFiles,
  ];
  if (totals.some((total) => typeof total !== "number" || !Number.isSafeInteger(total) || total < 0)) {
    throw new Error("The storage health response contains invalid totals.");
  }

  return {
    scannedAt: value.scannedAt,
    scannedFiles: value.scannedFiles as number,
    truncated: value.truncated,
    reviewedBytes: value.reviewedBytes as number,
    duplicateBytes: value.duplicateBytes as number,
    unhashedFiles: value.unhashedFiles as number,
    categories,
  };
}

export async function getStorageHealth() {
  return parseStorageHealth(await request<unknown>("/cloudence/storage-health"));
}

export async function getTrash(cursor?: string) {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  return request<{
    files: RetainedFile[];
    hasMore: boolean;
    nextCursor: string | null;
  }>(`/cloudence/library/trash${query}`);
}

export async function restoreTrash(id: string) {
  return request(`/cloudence/library/trash/${encodeURIComponent(id)}/restore`, {
    method: "POST",
  });
}

export async function purgeTrash(id: string) {
  return request(`/cloudence/library/trash/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function getFileVersions(id: string) {
  return request<{ versions: RetainedFile[]; canRestore: boolean }>(
    `/cloudence/library/files/${encodeURIComponent(id)}/versions`,
  );
}

export async function restoreFileVersion(id: string, versionId: string) {
  return request(
    `/cloudence/library/files/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
    { method: "POST" },
  );
}

export async function removeFileVersion(id: string, versionId: string) {
  return request(
    `/cloudence/library/files/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}`,
    { method: "DELETE" },
  );
}

export async function getFileVersionDownloadUrl(id: string, versionId: string) {
  return request<{ downloadUrl: string }>(
    `/cloudence/files/${encodeURIComponent(id)}/download?json=true&version=${encodeURIComponent(versionId)}`,
  );
}

export async function getProtectedLinks(id: string) {
  return request<{ links: ProtectedLink[] }>(
    `/cloudence/files/${encodeURIComponent(id)}/links`,
  );
}

export async function getSharedByMe(view: SharingView, cursor = ""): Promise<SharingDashboard> {
  const params = new URLSearchParams({ view });
  if (cursor) params.set("cursor", cursor);
  const result = await request<Omit<SharingDashboard, "documents" | "nextCursor"> & { documents: Record<string, unknown>[]; nextCursor: string | null }>(`/cloudence/sharing/shared-by-me?${params}`);
  return { ...result, documents: result.documents.map(normalizeFile), nextCursor: result.nextCursor ?? undefined };
}

export async function createProtectedLink(
  id: string,
  body: { password: string; days: number; maxDownloads: number },
) {
  return request<{ url: string }>(
    `/cloudence/files/${encodeURIComponent(id)}/links`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export async function revokeProtectedLink(id: string, linkId: string) {
  return request(
    `/cloudence/files/${encodeURIComponent(id)}/links/${encodeURIComponent(linkId)}`,
    { method: "DELETE" },
  );
}

export async function getStorageInsights() {
  const result = await request<StorageInsights>("/cloudence/storage-insights");
  if (
    !result ||
    typeof result.scannedAt !== "string" ||
    !Array.isArray(result.categories) ||
    !Array.isArray(result.largestFiles) ||
    !Array.isArray(result.suggestions)
  ) {
    throw new Error("The storage insights response is invalid.");
  }
  return result;
}

export async function getNotificationPreferences() {
  const result = await request<NotificationPreferences>(
    "/cloudence/notifications/preferences",
  );
  if (
    typeof result?.quotaAlertsEnabled !== "boolean" ||
    typeof result?.collaboratorActivityEnabled !== "boolean"
  ) {
    throw new Error("The notification preferences response is invalid.");
  }
  return result;
}

export async function updateNotificationPreferences(
  preferences: NotificationPreferences,
) {
  return request<{ saved: boolean }>(
    "/cloudence/notifications/preferences",
    { method: "PUT", body: JSON.stringify(preferences) },
  ).then(() => preferences);
}
