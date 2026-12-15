import type { WorkspacePatch } from "./browser-workspace";
import { isDashboard, isListing } from "./workspace-resources";

type FileChange = {
  file: CloudenceFile;
  changes?: Partial<CloudenceFile>;
  remove?: boolean;
  insert?: boolean;
};
function sectionKey(
  key: string,
): [string, string, string, string, number] | null {
  try {
    const value = JSON.parse(key);
    return value[0] === "section" ? value : null;
  } catch {
    return null;
  }
}
const sectionFor = (type: FileType) =>
  ({
    document: "documents",
    image: "images",
    video: "media",
    audio: "media",
    other: "others",
  })[type];

function searchInput(key: string): GetFilesProps | null {
  if (!key.startsWith("search:")) return null;
  try { return JSON.parse(key.slice(7)); } catch { return null; }
}

/** Update every cached copy, including search results and previously opened folders. */
export function changeWorkspaceFiles(changes: FileChange[]): WorkspacePatch {
  return (key, data, pending) => {
    const listing = isListing(data);
    const dashboard = isDashboard(data);
    if (!listing && !dashboard) return data;
    const scope = sectionKey(key);
    const search = searchInput(key);
    const outgoing = listing && key.startsWith("shared-by-me:files:");
    const original = listing ? data.documents : data.recentFiles;
    let documents = original;
    for (const change of changes) {
      const existing = documents.find((file) => file.$id === change.file.$id);
      const updated = {
        ...(existing || change.file),
        ...change.changes,
        pending: pending || undefined,
      };
      const matches = outgoing ? updated.isOwner && (updated.users.length > 0 || updated.hasProtectedLinks || data.folders.find(folder => folder.id === updated.folderId)?.sharedWith?.length) : scope ? (
        scope[1] === sectionFor(updated.type) &&
        (!scope[2] ||
          updated.name.toLowerCase().includes(scope[2].toLowerCase())) &&
        (scope[3] === "root" || updated.folderId === scope[3]))
        : search ? (
          (!search.types?.length || search.types.includes(updated.type)) &&
          (!search.section || search.section === sectionFor(updated.type)) &&
          (!search.folderId || search.folderId === updated.folderId) &&
          (!search.searchText || updated.name.toLowerCase().includes(search.searchText.toLowerCase()))
        ) : Boolean(existing);
      const shared = key === "shared-access";
      const include =
        !change.remove &&
        (dashboard
          ? Boolean(existing) || change.insert
          : shared
            ? updated.isOwner && updated.users.length > 0
            : matches && (Boolean(existing) || scope?.[4] === 0 || (search && !search.offset) || (outgoing && key === "shared-by-me:files:")));
      const index = documents.findIndex((file) => file.$id === updated.$id);
      if (index < 0 && !include) continue;
      documents = documents.filter((file) => file.$id !== updated.$id);
      if (include) {
        documents = [...documents];
        documents.splice(index < 0 ? 0 : index, 0, updated);
      }
    }
    if (documents === original) return data;
    documents = documents.slice(0, dashboard ? 10 : 100);
    return listing
      ? {
          ...data,
          documents,
          total: Math.max(
            0,
            data.total + documents.length - data.documents.length,
          ),
        }
      : { ...data, recentFiles: documents.slice(0, 10) };
  };
}

export function changeWorkspaceFolder(
  section: string,
  id: string,
  folder?: CloudenceFolder,
): WorkspacePatch {
  return (key, data, pending) => {
    const scope = sectionKey(key);
    if (key === "bookmarks" && data && typeof data === "object" && "pinned" in data && "folders" in data) {
      const saved = data as { pinned: string[]; folders: CloudenceFolder[] };
      if (!saved.pinned.includes(id)) return data;
      return { ...saved,
        pinned: folder ? saved.pinned : saved.pinned.filter(value => value !== id),
        folders: folder ? saved.folders.map(value => value.id === id ? { ...folder, pending: pending || undefined } : value) : saved.folders.filter(value => value.id !== id),
      };
    }
    const outgoingFolders = key.startsWith("shared-by-me:folders:");
    const outgoingFiles = key.startsWith("shared-by-me:files:");
    if (!isListing(data) || (scope?.[1] !== section && !outgoingFiles && !outgoingFolders)) return data;
    const folders = data.folders.filter(
      (item) => item.id !== id && item.id !== folder?.id,
    );
    if (folder && (!outgoingFolders || folder.sharedWith?.length)) folders.push({ ...folder, pending: pending || undefined });
    return {
      ...data,
      folders,
      documents: folder
        ? data.documents
        : data.documents.map((file) =>
            file.folderId === id ? { ...file, folderId: null } : file,
          ),
    };
  };
}
