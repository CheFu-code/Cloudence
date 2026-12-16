const FILE_TYPES = new Set<FileType>([
  "document",
  "image",
  "video",
  "audio",
  "other",
]);

function normalizeOwner(value: unknown): CloudenceFile["owner"] {
  const owner =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  return {
    id: typeof owner.id === "string" ? owner.id : "",
    fullName: typeof owner.fullName === "string" ? owner.fullName : "",
    email: typeof owner.email === "string" ? owner.email : "",
  };
}

/** Allowlist nested fields too: future API additions must not leak into props/cache. */
export function normalizeFile(file: Record<string, unknown>): CloudenceFile {
  const size = Number(file.size ?? 0);
  const type =
    typeof file.type === "string" && FILE_TYPES.has(file.type as FileType)
      ? (file.type as FileType)
      : "other";
  return {
    isOwner: file.isOwner === true,
    folderId: typeof file.folderId === "string" ? file.folderId : null,
    $id: String(file.id ?? ""),
    $createdAt: String(file.createdAt ?? ""),
    $updatedAt: String(file.updatedAt ?? ""),
    name: String(file.name ?? ""),
    type,
    extension: String(file.extension ?? ""),
    url: String(file.url || ""),
    size: Number.isFinite(size) && size >= 0 ? size : 0,
    owner: normalizeOwner(file.owner),
    users: Array.isArray(file.users)
      ? file.users.filter((user): user is string => typeof user === "string")
      : [],
    shareExpiresAt: file.shareExpiresAt
      ? String(file.shareExpiresAt)
      : undefined,
    ...(file.isOwner === true && file.hasProtectedLinks === true
      ? { hasProtectedLinks: true }
      : {}),
    ...(file.isOwner === true &&
    file.shareExpiresAtByUser &&
    typeof file.shareExpiresAtByUser === "object" &&
    !Array.isArray(file.shareExpiresAtByUser)
      ? {
          shareExpiresAtByUser: Object.fromEntries(
            Object.entries(file.shareExpiresAtByUser).filter(
              ([, value]) => value === null || typeof value === "string",
            ),
          ) as Record<string, string | null>,
        }
      : {}),
  };
}
