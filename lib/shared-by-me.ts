import { isListing } from "./cache/workspace-resources";
import type { WorkspacePatch } from "./cache/browser-workspace";

export type SharingView = "files" | "folders" | "links";
export type LinkStatus = "active" | "revoked" | "expired" | "limit-reached" | "unavailable" | "plan-inactive";
export type SharingLink = {
  id: string; fileId: string; fileName: string; createdAt: string; expiresAt: string | null;
  downloads: number; maxDownloads: number; revoked: boolean; status: LinkStatus; permission: "download"; pending?: boolean;
};
export type SharingDashboard = {
  documents: CloudenceFile[]; folders: CloudenceFolder[]; total: number; links: SharingLink[]; nextCursor?: string; scanned: number;
};

export function isSharingDashboard(value: unknown): value is SharingDashboard {
  if (!isListing(value)) return false;
  const data = value as typeof value & Partial<SharingDashboard>;
  return data.documents.every(file => file.isOwner) && typeof data.scanned === "number" && Array.isArray(data.links) &&
    data.links.every(link => link && typeof link.id === "string" && typeof link.fileId === "string" && typeof link.fileName === "string" &&
      ["active", "revoked", "expired", "limit-reached", "unavailable", "plan-inactive"].includes(link.status) &&
      typeof link.downloads === "number" && typeof link.maxDownloads === "number") &&
    (data.nextCursor === undefined || (typeof data.nextCursor === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(data.nextCursor)));
}

export function fileRecipients(file: CloudenceFile, folders: CloudenceFolder[], now = Date.now()) {
  const folder = folders.find(folder => folder.id === file.folderId);
  const direct = new Set(file.users.map(value => value.trim().toLowerCase()).filter(Boolean));
  const inherited = new Set((folder?.sharedWith || []).map(value => value.trim().toLowerCase()));
  return [...new Set([...direct, ...inherited])].sort().map(email => {
    const directExpiry = Object.prototype.hasOwnProperty.call(file.shareExpiresAtByUser || {}, email)
      ? file.shareExpiresAtByUser![email] : file.shareExpiresAt || null;
    const viaFolder = inherited.has(email);
    const expiresAt = viaFolder ? null : directExpiry;
    return { email, direct: direct.has(email), viaFolder, folder,
      directExpiry, expiresAt, status: expiresAt === null || Date.parse(expiresAt) > now ? "active" as const : "expired" as const };
  });
}

export function isOutgoingFile(file: CloudenceFile, folders: CloudenceFolder[]) {
  return file.isOwner && (file.users.length > 0 || file.hasProtectedLinks || Boolean(folders.find(folder => folder.id === file.folderId)?.sharedWith?.length));
}

export function folderRecipients(folder: CloudenceFolder) {
  return (folder.sharedWith || []).map(email => ({ email, direct: false, viaFolder: true, folder,
    directExpiry: null, expiresAt: null, status: "active" as const }));
}

export function linkStatus(link: SharingLink, now = Date.now()): LinkStatus {
  if (link.revoked || link.status === "revoked") return "revoked";
  if (!link.expiresAt || !(Date.parse(link.expiresAt) > now)) return "expired";
  if (link.downloads >= link.maxDownloads) return "limit-reached";
  return link.status;
}

const date = new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeStyle: "short" });
export function sharingExpiry(value?: string | null) {
  if (value === null || value === undefined) return "No expiry";
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? date.format(timestamp) : "Invalid expiry";
}

export function revokeLinkPatch(id: string): WorkspacePatch {
  return (key, data, pending) => key.startsWith("shared-by-me:links:") && isSharingDashboard(data)
    ? { ...data, links: data.links.map(link => link.id === id ? { ...link, revoked: true, status: "revoked", pending: pending || undefined } : link) } : data;
}
