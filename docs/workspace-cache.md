# Workspace caching and navigation

The workspace uses one account-scoped query store for file listings, dashboard,
bookmarks, sharing pages and search results. It deduplicates concurrent reads,
keeps confirmed data visible during refresh, and overlays optimistic mutations
with rollback. Introducing a second query store would duplicate those records and
their invalidation rules; the current implementation fixes the underlying delays.

Client snapshots restore validated session metadata before rendering a cached
view, rather than waiting for a React effect after a loading skeleton has painted.
Server rendering uses an empty snapshot to preserve hydration consistency. A full
reload displays restored data and revalidates each opened query once. In-session
navigation reuses confirmed data until explicit refresh or invalidation, without
polling or focus refetches. Missing data still needs a first network request.

Mutations retain the last confirmed saved data during an optimistic edit. On
success they patch both memory and saved pages, including pages evicted from
memory. Only affected queries revalidate, and only affected in-flight responses
are discarded. Unrelated pages and reads remain usable. Rollback removes only the
failed optimistic layer; uncertain write failures still reconcile. Other tabs
still invalidate conservatively for permission changes and uncertain mutations.
Known upload, folder metadata and bookmark changes use explicit query families,
including views that only the other tab has opened.

Browser reads use authenticated, same-origin `GET /api/workspace` requests instead
of joining the client's Server Action queue. The route only exposes known read
operations and reuses existing account-matching readers and backend permissions.
Responses remain `private, no-store`; cookies remain HttpOnly. Mutations continue
using their existing Server Actions. No additional backend endpoint is required.

All routes rendered by `WorkspaceContent`, including sharing and pinned folders,
use the same history navigation path. Their links disable Next's automatic route
prefetch to avoid duplicate server-render requests. A 120 ms hover/focus/touch
intent instead warms the exact query key, with at most two speculative reads,
request deduplication and a retry cooldown. Offline, data-saver and 2G connections
skip prefetch. It never scans every folder, downloads file bodies, or polls.

Memory and session storage remain bounded to 100 entries each. Session metadata
expires after 30 days, is sanitized to remove signed URLs and secrets, and normally
disappears when the tab is closed. Logout and account switches clear the store;
late responses cannot repopulate the previous account. Permission failures drop
denied data, and original files still require fresh backend access checks.

## Hover images

Large hover previews have a separate account-scoped memory cache. The first hover
fetches authenticated image bytes; subsequent hovers reuse a Blob URL for up to
five minutes, including across workspace navigation. Concurrent requests share
one fetch. File modification timestamps distinguish versions, and successful
file mutations discard affected previews. Explicit workspace refresh/invalidation,
logout, and account changes clear them; a page reload starts with an empty cache.

The cache retains at most 20 inactive/active entries with a 40 MiB budget, evicting
least-used inactive images first. Open previews are leased until closed; their
bytes can temporarily exceed the budget when several previews remain open.
Originals above 20 MiB fall back to the existing direct-image viewer rather than
retaining large buffers. Partial reads abort when their last viewer closes, and
failed responses are not cached. Blob URLs are revoked on eviction/cleanup.

No image data is written to session storage, local storage, IndexedDB, or a service
worker. Server `no-store` responses and fresh authorization on original-file
requests remain unchanged. A previously authorized cached image can remain
visible after remote access changes until expiry or refresh; it is not a grant
for future downloads.

## Avoiding redundant reads

Uploads reuse the layout entitlement for UI size checks, with the old server
lookup as a fallback when that entitlement was unavailable, plus a single recheck
before rejecting files a newly upgraded tier could permit. Upload authorization,
subscription, quota, malware and file checks still run on the backend for every
file. Confirmed uploads stay in the query store during the batch. Server cache
tags expire once, then only the uploaded sections, dashboard, filename searches
and outgoing sharing views revalidate. There is no layout/router refresh, no
bookmark reload, no unrelated section invalidation and no clearing other image
previews. Account changes discard late batch updates.

Folder creation, renaming and color changes use the confirmed folder in the write
response. Deletions, missing/legacy responses and uncertain pagination retain
revalidation. Personal bookmark changes keep confirmed IDs in memory and do not
evict image bytes; starred-file pagination still refreshes. Only confirmed
no-write results (such as a duplicate-upload response) skip rollback refetches.
Uncertain failures and interrupted initial/stale reads still reconcile.

Persistent workspace mutations no longer ask Next to render their authenticated
layout again: the query store updates those views. Server-rendered pages outside
that whitelist still use path revalidation. Bulk deletes invalidate the server
cache tag once for successful deletions, including partial success, rather than
once per file. Version downloads keep their fresh download authorization request
but do not invalidate workspace metadata or reread the version list.
