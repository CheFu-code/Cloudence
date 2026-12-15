import { fingerprintUpload } from '@/lib/upload-fingerprint';

export type UploadResult = { duplicate: true; name: string } | { duplicate: false; file: CloudenceFile };

function canceled(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('Upload canceled.', 'AbortError');
}

/** Lifetime is one selected batch: never persist fingerprints or reuse account results later. */
export function createUploadBatch(
  check: (hash: string, size: number, signal?: AbortSignal) => Promise<{ duplicate: boolean; name?: string }>,
) {
  const pending = new Map<string, Promise<UploadResult>>();
  return async (file: File, signal: AbortSignal, upload: () => Promise<CloudenceFile & { duplicate?: boolean }>): Promise<UploadResult> => {
    const hash = await fingerprintUpload(file, signal);
    canceled(signal);
    const key = hash ? `${hash}:${file.size}` : null;
    let previous = key ? pending.get(key) : undefined;
    while (previous) {
      // Identical selections wait for the first copy; a failed/canceled first upload permits retry.
      let abort: () => void = () => {};
      try {
        const result = await Promise.race([previous, new Promise<never>((_resolve, reject) => {
          abort = () => reject(new DOMException('Upload canceled.', 'AbortError'));
          signal.addEventListener('abort', abort, { once: true });
        })]);
        canceled(signal);
        return { duplicate: true, name: result.duplicate ? result.name : result.file.name };
      } catch {
        canceled(signal);
        if (key && pending.get(key) === previous) pending.delete(key);
      }
      finally { signal.removeEventListener('abort', abort); }
      previous = key ? pending.get(key) : undefined;
    }
    const operation = (async (): Promise<UploadResult> => {
      if (hash) {
        let match;
        try { match = await check(hash, file.size, signal); }
        catch { canceled(signal); /* Advisory check failures must not break uploads. */ }
        canceled(signal);
        if (match?.duplicate) return { duplicate: true, name: match.name || file.name };
      }
      const saved = await upload();
      return saved.duplicate ? { duplicate: true, name: saved.name } : { duplicate: false, file: saved };
    })();
    if (key) pending.set(key, operation);
    try { return await operation; }
    catch (error) { if (key && pending.get(key) === operation) pending.delete(key); throw error; }
  };
}
