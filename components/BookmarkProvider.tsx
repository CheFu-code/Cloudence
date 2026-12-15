"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { useWorkspaceAccount } from './WorkspaceCacheProvider';
import { useWorkspaceQuery } from '@/hooks/use-workspace-query';
import { setBookmark } from '@/lib/actions/bookmark.actions';
import { readBookmarks } from '@/lib/cache/workspace-reads';
import { changeBookmark, isBookmarks, type Bookmarks, type BookmarkKind } from '@/lib/bookmarks';
import { unwrapWorkspace } from '@/lib/cache/workspace-resources';
import { beginWorkspaceMutation } from '@/lib/cache/browser-workspace';
import { useToast } from '@/hooks/use-toast';

type BookmarkContext = {
  data?: Bookmarks;
  error?: string;
  pending: ReadonlySet<string>;
  retry: () => void;
  toggle: (kind: BookmarkKind, item: CloudenceFile | CloudenceFolder) => void;
};
const Context = createContext<BookmarkContext | null>(null);

export function BookmarkProvider({ children }: { children: ReactNode }) {
  const account = useWorkspaceAccount();
  const loader = useCallback(async () => unwrapWorkspace(await readBookmarks(account)), [account]);
  const query = useWorkspaceQuery('bookmarks', loader, isBookmarks);
  const locks = useRef(new Set<string>());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const { toast } = useToast();
  const toggle = async (kind: BookmarkKind, item: CloudenceFile | CloudenceFolder) => {
    if (!query.data || item.pending) return;
    const id = '$id' in item ? item.$id : item.id;
    const key = `${kind}:${id}`;
    if (locks.current.has(key)) return;
    const enabled = !query.data[kind].includes(id);
    const transaction = beginWorkspaceMutation(changeBookmark(kind, id, enabled, item), [kind === 'starred' ? `file:${id}` : `folders:${(item as CloudenceFolder).section}`]);
    if (!transaction) return;
    locks.current.add(key);
    setPending(new Set(locks.current));
    try {
      unwrapWorkspace(await setBookmark(account, kind, id, enabled));
      transaction.commit(undefined, {
        revalidate: key => key !== 'bookmarks',
        invalidatePreviews: false,
        prefixes: kind === 'starred' ? ['bookmarks', 'starred:'] : ['bookmarks'],
      });
      toast({ title: kind === 'starred' ? (enabled ? 'File starred' : 'Star removed') : (enabled ? 'Folder pinned' : 'Folder unpinned') });
    } catch (cause) {
      transaction.rollback();
      toast({ title: 'Could not save your change', description: `${cause instanceof Error ? cause.message : 'Please try again.'} Your previous selection was restored.`, className: 'error-toast' });
    } finally {
      locks.current.delete(key);
      setPending(new Set(locks.current));
    }
  };
  return <Context.Provider value={{ data: query.data, error: query.error, pending, toggle, retry: () => { query.refresh().catch(() => undefined); } }}>{children}</Context.Provider>;
}

export function useBookmarks() {
  const context = useContext(Context);
  if (!context) throw new Error('Bookmarks require the workspace provider.');
  return context;
}
