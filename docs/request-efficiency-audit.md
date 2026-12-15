# Request efficiency audit

The audit covered workspace reads/prefetch, filename and OCR search, optimistic
mutations, uploads, plan checks, bookmarks/folders, version/protected-link actions,
archive downloads, image previews, server cache tags and account/session handling.

## Implemented savings

| Operation | Removed work | Work retained |
| --- | --- | --- |
| Duplicate preflight | A second legacy-fingerprint query after an original-hash miss | One owner-scoped OR query, bounded results and mandatory availability/size checks |
| Upload batch | Per-file list refreshes, whole-workspace invalidation, router/layout refresh and repeated plan lookup when already known | Local duplicate preflight; backend upload checks; one server tag invalidation and refresh of affected query families after the batch |
| Confirmed duplicate upload | Refetch after removing its temporary optimistic copy | Reconciliation for uncertain failures or an interrupted stale/initial read |
| Star/pin | Repeat bookmark GET after its acknowledged update; unrelated image-preview eviction and cross-tab invalidation | Authorization on the write; authoritative starred pagination refresh |
| Folder create/rename/color | Full file-list GET when the write already returned the confirmed folder | Refresh for deletion, unknown responses and permission-sensitive changes |
| Version download | Reloading the version list and invalidating unrelated workspace pages | Fresh authenticated download request |
| Bulk delete | One server tag invalidation per successful file | Each file's authenticated delete, bounded concurrency, partial failure handling and one tag invalidation for the batch |
| Cached-view mutation | Next layout rerender repeating session/entitlement reads | Server authorization and query revalidation for uncertain result sets |

Potential subscription upgrades/renewals are checked once per batch before
rejecting a file that a higher tier could permit. Unknown layout entitlements
also retain their server lookup; ordinary allowed selections need neither call.

Counts are verified by request-count regression tests, not a production billing
measurement. A batch can still load a previously unopened destination while it is
running; that first read is necessary. Concurrent changes on other devices still
need refresh; the existing full-reload/explicit-refresh behavior is retained.

## Deliberately retained

- Session verification and account matching on server reads, including cache hits.
- Fresh authorization for originals, thumbnails, downloads, archive preparation,
  versions, protected links and shared resources. Signed URLs/tickets are not
  persisted or reused to bypass revocation, expiration or download limits.
- Conservative invalidation for deletes, sharing/permission changes, version
  mutations and cleanup where a local patch cannot prove the complete outcome.
- Reconciliation after uncertain write failures: a timeout/lost response may
  occur after the server committed the write. A rollback alone cannot prove the
  server's state.
- OCR claim/lease/save operations, entitlement checks and bounded result caches.
  Removing these could duplicate indexing, weaken Pro restrictions or expose
  stale access. There is no new polling or cross-user/server-wide content cache.
- First-load requests and bounded intent prefetch. Warm navigation already shares
  the query store; prefetch avoids offline, data-saver and 2G connections.

No new dependency, backend service or database schema was needed. A second query
cache would duplicate the existing store and would not by itself remove these
refresh chains. Private body responses remain no-store, metadata remains
account scoped (server caches also separate sessions), and existing cache
size/expiry bounds remain intact.

Duplicate preflight uses the existing owner/hash indexes and the installed
Firestore SDK's [OR queries](https://firebase.google.com/docs/firestore/query-data/queries#or_queries).
An empty lookup no longer runs two separate queries; Firebase documents a
[minimum read charge per query](https://firebase.google.com/docs/firestore/pricing#minimum_charge_for_queries).
There is no additional write or migration. Deploy the backend change as well as
the frontend; the previously added owner/original-hash and owner/stored-hash
indexes must be ready.

Future work requiring separate measurement: protected thumbnails still perform
fresh delivery authorization when requested. Removing those requests would need
a deliberate authorization design, not a public CDN/service-worker cache or
long-lived reusable delivery URL.
