import { isListing } from "./cache/workspace-resources";
import type { WorkspacePatch } from "./cache/browser-workspace";

export type SharingView = "files" | "folders" | "links";
export type LinkStatus =
  | "active"
  | "revoked"
  | "expired"
  | "limit-reached"
  | "unavailable"
  | "plan-inactive";
export type SharingLink = {
  id: string;
  fileId: string;
  fileName: string;
  createdAt: string;
  expiresAt: string | null;
  downloads: number;
  maxDownloads: number;
  revoked: boolean;
  status: LinkStatus;
  permission: "download";
  pending?: boolean;
};
export type SharingDashboard = {
  documents: CloudenceFile[];
  folders: CloudenceFolder[];
  total: number;
  links: SharingLink[];
  nextCursor?: string;
  scanned: number;
};

export function isSharingDashboard(value: unknown): value is SharingDashboard {
  if (!isListing(value)) return false;
  const data = value as typeof value & Partial<SharingDashboard>;
  return (
    data.documents.every((file) => file.isOwner) &&
    typeof data.scanned === "number" &&
    Array.isArray(data.links) &&
    data.links.every(
      (link) =>
        link &&
        typeof link.id === "string" &&
        typeof link.fileId === "string" &&
        typeof link.fileName === "string" &&
        [
          "active",
          "revoked",
          "expired",
          "limit-reached",
          "unavailable",
          "plan-inactive",
        ].includes(link.status) &&
        typeof link.downloads === "number" &&
        typeof link.maxDownloads === "number",
    ) &&
    (data.nextCursor === undefined ||
      (typeof data.nextCursor === "string" &&
        /^[a-zA-Z0-9_-]{1,128}$/.test(data.nextCursor)))
  );
}

export function fileRecipients(
  file: CloudenceFile,
  folders: CloudenceFolder[],
  now = Date.now(),
) {
  return recipientsForFolder(
    file,
    folders.find((folder) => folder.id === file.folderId),
    now,
  );
}

function recipientsForFolder(
  file: CloudenceFile,
  folder: CloudenceFolder | undefined,
  now: number,
) {
  const direct = new Set(
    file.users.map((value) => value.trim().toLowerCase()).filter(Boolean),
  );
  const inherited = new Set(
    (folder?.sharedWith || []).map((value) => value.trim().toLowerCase()),
  );
  return [...new Set([...direct, ...inherited])].sort().map((email) => {
    const directExpiry = Object.prototype.hasOwnProperty.call(
      file.shareExpiresAtByUser || {},
      email,
    )
      ? file.shareExpiresAtByUser![email]
      : file.shareExpiresAt || null;
    const viaFolder = inherited.has(email);
    const expiresAt = viaFolder ? null : directExpiry;
    return {
      email,
      direct: direct.has(email),
      viaFolder,
      folder,
      directExpiry,
      expiresAt,
      status:
        expiresAt === null || Date.parse(expiresAt) > now
          ? ("active" as const)
          : ("expired" as const),
    };
  });
}

export function isOutgoingFile(
  file: CloudenceFile,
  folders: CloudenceFolder[],
) {
  return (
    file.isOwner &&
    (file.users.length > 0 ||
      file.hasProtectedLinks ||
      Boolean(
        folders.find((folder) => folder.id === file.folderId)?.sharedWith
          ?.length,
      ))
  );
}

export function folderRecipients(folder: CloudenceFolder) {
  return (folder.sharedWith || []).map((email) => ({
    email,
    direct: false,
    viaFolder: true,
    folder,
    directExpiry: null,
    expiresAt: null,
    status: "active" as const,
  }));
}

export function linkStatus(link: SharingLink, now = Date.now()): LinkStatus {
  if (link.revoked || link.status === "revoked") return "revoked";
  if (!link.expiresAt || !(Date.parse(link.expiresAt) > now)) return "expired";
  if (link.downloads >= link.maxDownloads) return "limit-reached";
  return link.status;
}

type SharingItems = {
  files: {
    file: CloudenceFile;
    recipients: ReturnType<typeof fileRecipients>;
  }[];
  folders: {
    folder: CloudenceFolder;
    recipients: ReturnType<typeof folderRecipients>;
  }[];
  links: {
    link: SharingLink;
    file: CloudenceFile | undefined;
    name: string;
    status: LinkStatus;
  }[];
  count: number;
};

/** Build only the visible tab; index relationships once instead of searching per row. */
export function sharingItems(
  data: SharingDashboard | undefined,
  view: SharingView,
  search: string,
  now = Date.now(),
): SharingItems {
  const items: SharingItems = { files: [], folders: [], links: [], count: 0 };
  if (!data) return items;
  const needle = search.trim().toLowerCase();
  if (view === "files") {
    const folders = new Map(data.folders.map((folder) => [folder.id, folder]));
    for (const file of data.documents) {
      const folder = folders.get(file.folderId || "");
      if (
        !file.isOwner ||
        !(
          file.users.length ||
          file.hasProtectedLinks ||
          folder?.sharedWith?.length
        )
      )
        continue;
      const recipients = recipientsForFolder(file, folder, now);
      if (
        `${file.name} ${recipients.map((recipient) => recipient.email).join(" ")}`
          .toLowerCase()
          .includes(needle)
      )
        items.files.push({ file, recipients });
    }
    items.count = items.files.length;
  } else if (view === "folders") {
    for (const folder of data.folders) {
      if (
        folder.sharedWith?.length &&
        `${folder.name} ${folder.sharedWith.join(" ")}`
          .toLowerCase()
          .includes(needle)
      )
        items.folders.push({ folder, recipients: folderRecipients(folder) });
    }
    items.count = items.folders.length;
  } else {
    const files = new Map(data.documents.map((file) => [file.$id, file]));
    for (const link of data.links) {
      const file = files.get(link.fileId);
      const name = file?.name || link.fileName;
      if (!`${name} ${link.status} ${link.id}`.toLowerCase().includes(needle))
        continue;
      const status = linkStatus(link, now);
      items.links.push({
        link,
        file,
        name,
        status: !file && status === "active" ? "unavailable" : status,
      });
    }
    items.count = items.links.length;
  }
  return items;
}

const date = new Intl.DateTimeFormat("en-ZA", {
  dateStyle: "medium",
  timeStyle: "short",
});
export function sharingExpiry(value?: string | null) {
  if (value === null || value === undefined) return "No expiry";
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? date.format(timestamp) : "Invalid expiry";
}

export function revokeLinkPatch(id: string): WorkspacePatch {
  return (key, data, pending) =>
    key.startsWith("shared-by-me:links:") && isSharingDashboard(data)
      ? {
          ...data,
          links: data.links.map((link) =>
            link.id === id
              ? {
                  ...link,
                  revoked: true,
                  status: "revoked",
                  pending: pending || undefined,
                }
              : link,
          ),
        }
      : data;
}
