import type { WorkspacePatch } from './cache/browser-workspace';
import { isListing } from './cache/workspace-resources';

export type Bookmarks = { starred: string[]; pinned: string[]; folders: CloudenceFolder[] };
export type BookmarkKind = 'starred' | 'pinned';

export function isBookmarks(value: unknown): value is Bookmarks {
  if (!value || typeof value !== 'object') return false;
  const item = value as Bookmarks;
  return Array.isArray(item.starred) && item.starred.every(id => typeof id === 'string') &&
    Array.isArray(item.pinned) && item.pinned.every(id => typeof id === 'string') &&
    Array.isArray(item.folders) && item.folders.every(folder => typeof folder?.id === 'string' && typeof folder.name === 'string' && ['documents', 'images', 'media', 'others'].includes(folder.section));
}

export function changeBookmark(kind: BookmarkKind, id: string, enabled: boolean, item: CloudenceFile | CloudenceFolder): WorkspacePatch {
  return (key, data) => {
    if (key === 'bookmarks' && isBookmarks(data)) {
      const ids = data[kind].filter(value => value !== id);
      const folders = kind === 'pinned' ? data.folders.filter(folder => folder.id !== id) : data.folders;
      return { ...data, [kind]: enabled ? [id, ...ids] : ids,
        folders: kind === 'pinned' && enabled ? [item as CloudenceFolder, ...folders] : folders };
    }
    if (kind === 'starred' && key.startsWith('starred:') && isListing(data)) {
      const documents = data.documents.filter(file => file.$id !== id);
      if (enabled && key === 'starred:0') documents.unshift(item as CloudenceFile);
      return { ...data, documents: documents.slice(0, 100), total: documents.length };
    }
    return data;
  };
}
