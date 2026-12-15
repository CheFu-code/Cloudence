// Private image bytes live only in this tab, never in persistent/browser HTTP caches.
export const PREVIEW_TTL = 5 * 60_000;
export const MAX_PREVIEW_BYTES = 40 * 1024 ** 2;
export const MAX_PREVIEW_IMAGE_BYTES = 20 * 1024 ** 2;
export const MAX_PREVIEW_ENTRIES = 20;

type Entry = {
  source: string;
  url?: string;
  bytes: number;
  expires: number;
  users: number;
  disposed: boolean;
  controller: AbortController;
  ready: Promise<string>;
};
const entries = new Map<string, Entry>();
let activeAccount: string | null = null;
let bytes = 0;
const keyFor = (account: string, src: string, version: string) => JSON.stringify([account, src, version]);

function dispose(key: string, entry: Entry) {
  if (entries.get(key) === entry) entries.delete(key);
  if (entry.disposed) return;
  entry.disposed = true;
  entry.controller.abort();
  bytes -= entry.bytes;
  if (entry.url?.startsWith('blob:')) URL.revokeObjectURL(entry.url);
}

function trim() {
  for (const [key, entry] of entries) {
    if (entry.users) continue;
    if (entry.expires <= Date.now() || entries.size > MAX_PREVIEW_ENTRIES || bytes > MAX_PREVIEW_BYTES)
      dispose(key, entry);
  }
}

export function clearImagePreviews() {
  for (const [key, entry] of entries) dispose(key, entry);
}

export function activateImagePreviewCache(account: string | null) {
  if (activeAccount !== account) clearImagePreviews();
  activeAccount = account;
}

export function invalidateImagePreviews(resources: string[]) {
  const ids = new Set(resources.filter(value => value.startsWith('file:')).map(value => value.slice(5)));
  if (!ids.size) return;
  for (const [key, entry] of entries) {
    const id = /\/cloudence\/files\/([^/?]+)\/content(?:\?|$)/.exec(entry.source)?.[1];
    if (id && ids.has(id)) dispose(key, entry);
  }
}

export function peekImagePreview(account: string, src: string, version = '') {
  if (account !== activeAccount) return undefined;
  const entry = entries.get(keyFor(account, src, version));
  return entry && !entry.disposed && entry.expires > Date.now() ? entry.url : undefined;
}

/** Retain already-loaded bytes only. A cache miss must never start a request. */
export function acquireCachedImagePreview(account: string, src: string, version = '') {
  if (!account || account !== activeAccount) return undefined;
  const key = keyFor(account, src, version);
  const entry = entries.get(key);
  if (!entry || entry.disposed || entry.expires <= Date.now() || !entry.url?.startsWith('blob:')) return undefined;
  return { url: entry.url, ...leaseEntry(key, entry) };
}

export function removeImagePreview(account: string, src: string, version = '') {
  const key = keyFor(account, src, version);
  const entry = entries.get(key);
  if (entry) dispose(key, entry);
}

async function readImage(response: Response, signal: AbortSignal): Promise<Blob | null> {
  const type = response.headers.get('content-type') || '';
  if (!response.ok || !type.toLowerCase().startsWith('image/')) {
    await response.body?.cancel();
    throw new Error('Preview could not be loaded.');
  }
  if (Number(response.headers.get('content-length')) > MAX_PREVIEW_IMAGE_BYTES) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Preview is empty.');
  const chunks: BlobPart[] = [];
  let size = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > MAX_PREVIEW_IMAGE_BYTES) { await reader.cancel(); return null; }
      chunks.push(part.value);
    }
  } finally { reader.releaseLock(); }
  return new Blob(chunks, { type });
}

/** A lease keeps an open preview alive while inactive images are evicted by LRU. */
export function acquireImagePreview(account: string, src: string, version = '') {
  if (!account || account !== activeAccount) throw new Error('Your account changed.');
  // A caller-owned upload preview already resides in memory.
  if (src.startsWith('blob:') || src.startsWith('data:')) return { ready: Promise.resolve(src), release() {} };
  trim();
  const key = keyFor(account, src, version);
  let entry = entries.get(key);
  if (entry && entry.expires <= Date.now()) { dispose(key, entry); entry = undefined; }
  if (!entry) {
    const current: Entry = { source: src, bytes: 0, expires: Infinity, users: 0, disposed: false,
      controller: new AbortController(), ready: Promise.resolve('') };
    entries.set(key, current);
    const timeout = setTimeout(() => current.controller.abort(), 30_000);
    current.ready = (async () => {
      const response = await fetch(src, { credentials: 'include', cache: 'no-store', redirect: 'error', signal: current.controller.signal });
      const image = await readImage(response, current.controller.signal);
      current.controller.signal.throwIfAborted();
      if (current.disposed || activeAccount !== account) throw new DOMException('Preview cancelled.', 'AbortError');
      // Oversized originals retain the existing direct-image path without keeping
      // large buffers in the app cache. The original URL still checks access.
      if (!image) { dispose(key, current); return src; }
      current.url = URL.createObjectURL(image);
      current.bytes = image.size;
      current.expires = Date.now() + PREVIEW_TTL;
      bytes += image.size;
      trim();
      return current.url;
    })().catch(error => { dispose(key, current); throw error; }).finally(() => clearTimeout(timeout));
    entry = current;
  }
  return leaseEntry(key, entry);
}

function leaseEntry(key: string, entry: Entry) {
  entries.delete(key);
  entries.set(key, entry);
  entry.users++;
  const leased = entry;
  let released = false;
  return {
    ready: leased.ready,
    release() {
      if (released) return;
      released = true;
      leased.users--;
      if (!leased.url && !leased.users) dispose(key, leased);
      trim();
    },
  };
}
