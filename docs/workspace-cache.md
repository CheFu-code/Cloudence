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
failed optimistic layer. Other tabs still invalidate conservatively because they
may have cached destination/search pages the editing tab has never opened.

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
