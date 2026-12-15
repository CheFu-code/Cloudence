import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex } from '@noble/hashes/utils';

// Incremental reads bound memory even for the largest supported upload.
self.onmessage = async ({ data }: MessageEvent<File>) => {
  const hash = sha256.create();
  try {
    for (let offset = 0; offset < data.size; offset += 1024 * 1024) {
      hash.update(new Uint8Array(await data.slice(offset, offset + 1024 * 1024).arrayBuffer()));
    }
    self.postMessage({ sha256: bytesToHex(hash.digest()) });
  } catch {
    self.postMessage({ error: true });
  } finally {
    hash.destroy();
  }
};
