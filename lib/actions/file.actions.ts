"use server";

import { revalidatePath } from "next/cache";
import { sessionHeaders } from "@/lib/session-headers";
import { normalizeFile } from "@/lib/cloudence-file";
import { normalizeEmails, renameFilename } from "@/lib/file-input";
import { cachedWorkspaceRead, invalidateWorkspaceCache } from "@/lib/workspace-cache";
import { mapConcurrent } from "@/lib/map-concurrent";
import { isCachedWorkspacePath } from "@/lib/cache/workspace-paths";

const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.chefu.co.za";

function apiUrl(path: string) {
    return `${API_BASE_URL.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}

function refreshServerPage(path: string) {
    // Persistent views update through their query store. Re-rendering the layout
    // repeats session/entitlement reads without making those views fresher.
    if (!isCachedWorkspacePath(path.split('?')[0])) revalidatePath(path);
}

function getDevelopmentWorkspaceMock(path: string): unknown | undefined {
    if (process.env.NODE_ENV !== "development") return undefined;

    if (path.startsWith("/cloudence/files/dashboard")) {
        return {
            recentFiles: [],
            quota: {
                image: { size: 0, latestDate: "" },
                document: { size: 0, latestDate: "" },
                video: { size: 0, latestDate: "" },
                audio: { size: 0, latestDate: "" },
                other: { size: 0, latestDate: "" },
                used: 0,
                all: 0,
            },
        };
    }

    if (path.startsWith("/cloudence/files/usage")) {
        return {
            image: { size: 0, latestDate: "" },
            document: { size: 0, latestDate: "" },
            video: { size: 0, latestDate: "" },
            audio: { size: 0, latestDate: "" },
            other: { size: 0, latestDate: "" },
            used: 0,
            all: 0,
            plan: "free",
            expiresAt: null,
        };
    }

    if (path.startsWith("/cloudence/files?")) {
        return { total: 0, documents: [], folders: [] };
    }

    return undefined;
}

/** JSON fetch — adds Content-Type automatically. */
async function request<T>(
    path: string,
    init: RequestInit = {},
    cached = false,
    invalidate = true,
): Promise<T> {
    const developmentMock = getDevelopmentWorkspaceMock(path);
    if (developmentMock !== undefined) {
        return developmentMock as T;
    }

    const authHeaders = await sessionHeaders();
    const load = async () => {
        const response = await fetch(apiUrl(path), {
            ...init,
            cache: "no-store",
            headers: {
                ...authHeaders,
                "Content-Type": "application/json",
                ...(init.headers || {}),
            },
        });
        const data = (await response.json().catch(() => null)) as
            | (T & { message?: string; error?: string })
            | null;

        if (!response.ok) {
            throw Object.assign(new Error(data?.message || data?.error || "Cloudence file request failed."), { status: response.status });
        }

        return data as T;
    };
    if (cached && (!init.method || init.method === "GET")) {
        return cachedWorkspaceRead(apiUrl(path), authHeaders, load);
    }
    const data = await load();
    if (invalidate && init.method && init.method !== "GET") await invalidateWorkspaceCache();
    return data;
}
/** Like `request` but never throws — returns `{ error }` on failure so the
 *  message survives Next.js server-action serialisation in production. */
async function safeRequest<T = Record<string, unknown>>(
    path: string,
    init: RequestInit = {},
    invalidate = true,
): Promise<T | { error: string }> {
    try {
        return await request<T>(path, init, false, invalidate);
    } catch (err) {
        return { error: err instanceof Error ? err.message : "Something went wrong. Please try again." };
    }
}

export async function getFiles({
    types = [],
    searchText = "",
    sort = "",
    limit,
    section,
    folderId,
    offset,
}: GetFilesProps, fresh = false) {
    const params = new URLSearchParams();
    if (types.length === 1) {
        params.set("type", types[0]);
    } else if (types.length > 1) {
        params.set("types", types.join(","));
    }
    if (searchText) params.set("search", searchText);
    if (limit) params.set("limit", String(limit));
    if (section) params.set("section", section);
    if (folderId) params.set("folder", folderId);
    if (offset) params.set("offset", String(offset));
    params.set("sort", sort || "$createdAt-desc");

    const result = await request<{
        total: number;
        documents: Record<string, unknown>[];
        folders?: CloudenceFolder[];
        nextOffset?: number;
    }>(`/cloudence/files?${params.toString()}`, {}, !fresh);

    return {
        total: result.total,
        documents: result.documents.map(normalizeFile),
        folders: result.folders || [],
        nextOffset: result.nextOffset,
    };
}

export async function getSharedWithMeFiles(cursor = "", folderCursor = "", folderId = "") {
    const params = new URLSearchParams();
    if (cursor) params.set("cursor", cursor);
    if (folderCursor) params.set("folderCursor", folderCursor);
    if (folderId) params.set("folder", folderId);
    const result = await request<{ documents: Record<string, unknown>[]; nextCursor: string | null; sharedFolders: SharedCloudenceFolder[]; nextFolderCursor: string | null; sharedFolder?: SharedCloudenceFolder }>(`/cloudence/files/shared-with-me?${params}`);
    const documents = result.documents.map(normalizeFile);
    return { documents, total: documents.length, folders: [] as CloudenceFolder[], nextCursor: result.nextCursor ?? undefined,
        sharedFolders: result.sharedFolders || [], nextFolderCursor: result.nextFolderCursor ?? undefined, sharedFolder: result.sharedFolder };
}

export async function getTotalSpaceUsed(fresh = false) {
    return request<{
        image: { size: number; latestDate: string };
        document: { size: number; latestDate: string };
        video: { size: number; latestDate: string };
        audio: { size: number; latestDate: string };
        other: { size: number; latestDate: string };
        used: number;
        all: number;
        plan?: string;
        expiresAt?: string | null;
    }>("/cloudence/files/usage", {}, !fresh);
}

export async function getUploadPlan(): Promise<"free" | "50gb" | "100gb"> {
    const usage = await getTotalSpaceUsed();
    const isActive = typeof usage.expiresAt === "string" && Date.parse(usage.expiresAt) > Date.now();
    return isActive && (usage.plan === "50gb" || usage.plan === "100gb")
        ? usage.plan
        : "free";
}


export async function getDashboardData(fresh = false) {
    const result = await request<{
        recentFiles: Record<string, unknown>[];
        quota: {
            image: { size: number; latestDate: string };
            document: { size: number; latestDate: string };
            video: { size: number; latestDate: string };
            audio: { size: number; latestDate: string };
            other: { size: number; latestDate: string };
            used: number;
            all: number;
        };
    }>("/cloudence/files/dashboard", {}, !fresh);

    return {
        recentFiles: result.recentFiles.map(normalizeFile),
        quota: result.quota,
    };
}

export async function renameFile({ fileId, name, extension, path }: RenameFileProps) {
    if (!name.trim()) return { error: "A file name is required." };
    const result = await safeRequest<Record<string, unknown>>(`/cloudence/files/${fileId}`, {
        body: JSON.stringify({ name: renameFilename(name, extension) }),
        method: "PATCH",
    });

    if ("error" in result) return result;
    refreshServerPage(path);
    return normalizeFile(result);
}

export async function updateFileUsers({ fileId, emails, addEmails, removeEmails, path, shareExpiresAt }: UpdateFileUsersProps) {
    const result = await safeRequest<Record<string, unknown>>(`/cloudence/files/${fileId}`, {
        body: JSON.stringify({
            ...(emails !== undefined ? { users: normalizeEmails(emails) } : {}),
            ...(addEmails !== undefined ? { addUsers: normalizeEmails(addEmails) } : {}),
            ...(removeEmails !== undefined ? { removeUsers: normalizeEmails(removeEmails) } : {}),
            ...(shareExpiresAt !== undefined ? { shareExpiresAt } : {}),
        }),
        method: "PATCH",
    });

    if ("error" in result) return result;
    refreshServerPage(path);
    return normalizeFile(result);
}

export async function deleteFile({ fileId, path }: DeleteFileProps) {
    const result = await safeRequest<Record<string, unknown>>(`/cloudence/files/${fileId}`, { method: "DELETE" });
    if ("error" in result) return result;
    refreshServerPage(path);
    return { status: "success" };
}

export async function deleteFiles({ fileIds, path }: { fileIds: string[]; path: string }) {
    const ids = [...new Set(fileIds)];
    if (!ids.length || ids.length > 50) return { error: "Select between 1 and 50 files." };
    const results = await mapConcurrent(ids, async (id) => {
        const result = await safeRequest(`/cloudence/files/${encodeURIComponent(id)}`, { method: "DELETE" }, false);
        return "error" in result ? { id, error: String(result.error) } : { id };
    });
    const deletedIds = results.filter((item) => !item.error).map((item) => item.id);
    if (deletedIds.length) {
        await invalidateWorkspaceCache();
        refreshServerPage(path);
    }
    return { deletedIds, failed: results.filter((item) => item.error) };
}

export async function getFileDownloadUrl(fileId: string) {
    return safeRequest<{
        downloadUrl: string;
        name: string;
        sha256?: string;
        size: number;
    }>(`/cloudence/files/${fileId}/download?json=true`);
}

/** Signed links are generated on demand and never enter the workspace cache. */
export async function getFileDownloadUrls(fileIds: string[]) {
    const ids = [...new Set(fileIds)];
    if (!ids.length || ids.length > 50) return { error: "Select between 1 and 50 files." };
    return { downloads: await mapConcurrent(ids, async (id) => ({ id, ...await getFileDownloadUrl(id) })) };
}

export async function saveFolder(input: { section: string; name?: string; id?: string; remove?: boolean; refresh?: boolean; color?: string | null }) {
    if (!["documents", "images", "media", "others"].includes(input.section)) return { error: "Choose a valid section." };
    const result = await safeRequest<{ status: string; folders?: CloudenceFolder[] }>(`/cloudence/files/folders${input.id ? `/${encodeURIComponent(input.id)}` : ""}`, {
        method: input.remove ? "DELETE" : input.id ? "PATCH" : "POST",
        ...(!input.remove ? { body: JSON.stringify({ section: input.section, name: input.name, color: input.color }) } : {}),
    });
    if ("error" in result) return result;
    if (input.refresh !== false) refreshServerPage(`/${input.section}`);
    return result;
}

export async function updateFolderSharing(id: string, users: string[]) {
    return safeRequest<{ folder: CloudenceFolder }>(`/cloudence/files/folders/${encodeURIComponent(id)}/sharing`, { method: "PATCH", body: JSON.stringify({ users }) });
}

export async function moveFileToFolder({ fileId, folderId, path }: { fileId: string; folderId: string | null; path: string }) {
    const result = await safeRequest<{ status: string }>(`/cloudence/files/${encodeURIComponent(fileId)}/folder`, {
        method: "PATCH", body: JSON.stringify({ folderId }),
    });
    if ("error" in result) return result;
    refreshServerPage(path);
    return result;
}

export async function moveFilesToFolder({ fileIds, folderId, path }: { fileIds: string[]; folderId: string | null; path: string }) {
    if (!fileIds.length || fileIds.length > 50) return { error: "Select between 1 and 50 files." };
    const result = await safeRequest<{ status: string; moved: number }>("/cloudence/files/folders/move", {
        method: "POST", body: JSON.stringify({ fileIds, folderId }),
    });
    if ("error" in result) return result;
    refreshServerPage(path);
    return result;
}

export async function createFolderAndMoveFiles({ section, name, fileIds, path }: { section: string; name: string; fileIds: string[]; path: string }): Promise<{ folder: CloudenceFolder; moved: number } | { error: string; folder?: CloudenceFolder }> {
    const trimmed = name.trim();
    const ids = [...new Set(fileIds)];
    if (!ids.length || ids.length > 50) return { error: "Select between 1 and 50 files." };
    if (!trimmed || trimmed.length > 80) return { error: "Choose a folder name between 1 and 80 characters." };
    const created = await saveFolder({ section, name: trimmed, refresh: false });
    if ("error" in created) return created;
    let folder: CloudenceFolder | undefined;
    try {
        // Current API returns folders with creation; only legacy responses need a read.
        const folders = created.folders || (await getFiles({ types: [], section, limit: 1 }, true)).folders;
        folder = folders.find((item) => item.section === section && item.name === trimmed);
        if (!folder) return { error: "The folder was created but its destination could not be resolved. Refresh and try moving again." };
        const moved = await moveFilesToFolder({ fileIds: ids, folderId: folder.id, path });
        if ("error" in moved) { refreshServerPage(path); return { error: moved.error, folder }; }
        return { folder, moved: moved.moved };
    } catch (error) {
        refreshServerPage(path);
        return { error: error instanceof Error ? error.message : "Please refresh and try again.", folder };
    }
}

export async function cleanupFolderPlacements(path: string) {
    const result = await safeRequest<{ status: string; cleaned: number; checked: number; remaining: number }>("/cloudence/files/folders/cleanup", { method: "POST" });
    if ("error" in result) return result;
    refreshServerPage(path);
    return result;
}

/** Direct browser uploads bypass server actions, so invalidate once per batch. */
export async function refreshWorkspace() {
    await invalidateWorkspaceCache();
}

