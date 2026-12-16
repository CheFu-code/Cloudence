export const MAX_BULK_MOVE = 50;
export const NO_MOVE_DESTINATION = "__select_destination__";

export function canMoveFile(
  file: Pick<CloudenceFile, "folderId" | "pending">,
  destination: string | null,
) {
  return (
    !file.pending &&
    destination !== NO_MOVE_DESTINATION &&
    (file.folderId || null) !== (destination || null)
  );
}

/** Omit destinations where every selected file already lives, including root. */
export function moveDestinations(
  folders: CloudenceFolder[],
  files: CloudenceFile[],
) {
  return [
    { id: "", name: "Outside folders" },
    ...folders
      .filter((folder) => !folder.pending)
      .map(({ id, name }) => ({ id, name })),
  ].filter((destination) =>
    files.some((file) => canMoveFile(file, destination.id)),
  );
}

export function folderHref(
  section: string,
  currentQuery: string,
  folderId?: string,
  offset = 0,
) {
  const query = new URLSearchParams(currentQuery);
  if (folderId) query.set("folder", folderId);
  else query.delete("folder");
  if (offset > 0) query.set("offset", String(offset));
  else query.delete("offset");
  query.delete("filter");
  return `/${section}${query.size ? `?${query}` : ""}`;
}

export function visibleFolders(
  folders: CloudenceFolder[],
  query: string,
  order: string,
  pinned: readonly string[] = [],
) {
  const search = query.trim().toLowerCase();
  const pinnedIds = new Set(pinned);
  const filtered = folders.filter((folder) =>
    folder.name.toLowerCase().includes(search),
  );
  return filtered.sort(
    (a, b) =>
      Number(pinnedIds.has(b.id)) - Number(pinnedIds.has(a.id)) ||
      (order === "newest"
        ? b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)
        : (order === "name-desc" ? -1 : 1) *
          (a.name.localeCompare(b.name, undefined, {
            numeric: true,
            sensitivity: "base",
          }) || a.id.localeCompare(b.id))),
  );
}
