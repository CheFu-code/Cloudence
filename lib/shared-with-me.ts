import type { getSharedWithMeFiles } from "./actions/file.actions";
import { isListing } from "./cache/workspace-resources";

export type SharedWithMeListing = Awaited<ReturnType<typeof getSharedWithMeFiles>>;

export function isSharedWithMeListing(value: unknown): value is SharedWithMeListing {
  if (!isListing(value)) return false;
  const data = value as typeof value & Partial<SharedWithMeListing>;
  const cursor = data.nextCursor;
  const validCursor = (value: unknown) => value === undefined || (typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value));
  const validFolder = (value: unknown): value is SharedCloudenceFolder => Boolean(value && typeof value === "object" &&
    typeof (value as SharedCloudenceFolder).id === "string" && typeof (value as SharedCloudenceFolder).name === "string" &&
    typeof (value as SharedCloudenceFolder).ownerId === "string" && (value as SharedCloudenceFolder).readOnly === true);
  return validCursor(cursor) && validCursor(data.nextFolderCursor) && Array.isArray(data.sharedFolders) && data.sharedFolders.every(validFolder) &&
    (data.sharedFolder === undefined || validFolder(data.sharedFolder));
}

export function activeReceivedFiles(files: CloudenceFile[], now = Date.now()) {
  return files.filter(file => !file.isOwner && (!file.shareExpiresAt || Date.parse(file.shareExpiresAt) > now));
}
