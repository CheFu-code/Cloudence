"use server";

import { sessionHeaders } from '@/lib/session-headers';
import { getCurrentUser } from './user.actions';
import { normalizeFile } from '@/lib/cloudence-file';
import { invalidateWorkspaceCache } from '@/lib/workspace-cache';
import type { Bookmarks, BookmarkKind } from '@/lib/bookmarks';

async function request<T>(account: string, path = '', init: RequestInit = {}) {
  const user = await getCurrentUser();
  if (!user || user.$id !== account) throw Object.assign(new Error('Your account changed. Please sign in again.'), { status: 401 });
  const headers = await sessionHeaders();
  const base = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.chefu.co.za';
  const response = await fetch(`${base.replace(/\/$/, '')}/cloudence/bookmarks${path}`, {
    ...init, cache: 'no-store', headers: { ...headers, 'Content-Type': 'application/json' },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw Object.assign(new Error(data?.message || 'Unable to update your saved items.'), { status: response.status });
  return data as T;
}

async function safe<T>(loader: () => Promise<T>) {
  try { return { data: await loader() }; }
  catch (cause) {
    return { error: cause instanceof Error ? cause.message : 'Please try again.', status: (cause as { status?: number })?.status || 500 };
  }
}

export async function readBookmarks(account: string) {
  return safe(() => request<Bookmarks>(account));
}

export async function setBookmark(account: string, kind: BookmarkKind, id: string, enabled: boolean) {
  return safe(async () => {
    const data = await request<{ status: string }>(account, '', { method: 'PUT', body: JSON.stringify({ kind, id, enabled }) });
    await invalidateWorkspaceCache();
    return data;
  });
}

export async function readStarredFiles(account: string, offset = 0) {
  return safe(async () => {
    const data = await request<{ documents: Record<string, unknown>[]; nextOffset: number | null }>(account, `/files?offset=${offset}`);
    return { documents: data.documents.map(normalizeFile), total: data.documents.length, folders: [] as CloudenceFolder[], nextOffset: data.nextOffset ?? undefined };
  });
}
