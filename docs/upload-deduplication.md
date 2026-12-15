# Upload bandwidth savings

Normal web uploads first calculate SHA-256 locally in a short-lived worker. The worker reads 1 MiB slices using the incremental API from [noble-hashes](https://github.com/paulmillr/noble-hashes), keeping hashing off the UI thread and avoiding a whole-file memory allocation. At most three upload queue jobs (including hashing) run together. Workers terminate on completion, cancellation, error or a 60-second timeout.

`POST /cloudence/files/upload-check` receives only `{sha256, size}` with the existing authenticated session. The backend looks exclusively for available files owned by that account, returns only duplicate status and the existing filename, and uses private/no-store responses. A match skips multipart upload and produces the “This file is already uploaded” toast. Identical files in a single selection share the first check/transfer. Batch-only state is discarded afterward; there is no persistent fingerprint cache or cross-account lookup.

The check is advisory. An unavailable/older API, unsupported worker or failed hash falls back to normal upload. Lookup requests time out after eight seconds. Versions continue through their existing explicit upload flow. Normal uploads retain all size, malware, DLP, ownership, quota and server-side content checks; a claimed fingerprint never creates a file or grants access.

The backend independently stores `originalSha256` and `originalSize` before image metadata removal or SVG sanitization, alongside the existing stored-content `sha256`. These fields stay internal. New uploads can therefore be recognized using their original local bytes even when stored bytes differ. Version restores swap both fingerprints with their corresponding content. Older unchanged files can match their existing stored-content hash. Older transformed images need one normal repeat upload; a verified server duplicate then records the original fingerprint transactionally. No historical file bodies are downloaded for backfilling.

Simultaneous uploads from different tabs/devices can still race before either file is committed. Preflight reduces duplicate transfers; it is not an upload reservation or a guarantee against every concurrent duplicate.

## Release

Deploy the backend and its `firestore.indexes.json` (owner + original SHA-256 and owner + stored SHA-256), followed by the web changes. The existing Firebase deployment config points to that index file. There are no Firestore rules or Cloudflare Worker changes. Until the backend/indexes are ready, the frontend falls back to verified normal uploads.
