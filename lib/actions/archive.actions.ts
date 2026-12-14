"use server";

import { getCurrentUser } from './user.actions';
import { sessionHeaders } from '@/lib/session-headers';

export async function prepareArchive(account: string, input: { fileIds?: string[]; folderId?: string }) {
  try {
    const user = await getCurrentUser();
    if (!user || user.$id !== account) return { error: 'Your account changed. Please sign in again.' };
    const base = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.chefu.co.za';
    const response = await fetch(`${base.replace(/\/$/, '')}/cloudence/archives/prepare`, {
      method: 'POST', cache: 'no-store', headers: { ...await sessionHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify(input),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) return { error: typeof data?.message === 'string' ? data.message : 'Could not prepare the ZIP download.' };
    if (typeof data?.path !== 'string' || !data.path.startsWith('/cloudence/archives/download?') || typeof data.name !== 'string') return { error: 'Invalid ZIP download response.' };
    return { url: new URL(data.path, base).toString(), name: data.name as string, files: Number(data.files), bytes: Number(data.bytes) };
  } catch (cause) { return { error: cause instanceof Error ? cause.message : 'Could not prepare your ZIP. Please try again.' }; }
}
