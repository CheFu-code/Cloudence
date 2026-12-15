/** Unsupported/failed workers fall back to the existing, verified upload flow. */
export function fingerprintUpload(file: File, signal?: AbortSignal): Promise<string | null> {
  if (signal?.aborted) return Promise.reject(new DOMException('Upload canceled.', 'AbortError'));
  if (typeof Worker === 'undefined') return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('../workers/upload-fingerprint.worker.ts', import.meta.url));
    } catch { resolve(null); return; }
    const finish = (hash: string | null, aborted = false) => {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', cancel);
      worker.terminate();
      if (aborted) reject(new DOMException('Upload canceled.', 'AbortError'));
      else resolve(hash);
    };
    const cancel = () => finish(null, true);
    const timeout = setTimeout(() => finish(null), 60_000);
    worker.onmessage = ({ data }) => finish(typeof data?.sha256 === 'string' && /^[a-f0-9]{64}$/.test(data.sha256) ? data.sha256 : null);
    worker.onerror = event => { event.preventDefault(); finish(null); };
    worker.onmessageerror = () => finish(null);
    signal?.addEventListener('abort', cancel, { once: true });
    try { worker.postMessage(file); } catch { finish(null); }
  });
}
