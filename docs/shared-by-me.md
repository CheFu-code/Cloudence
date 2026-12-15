# Shared by me

`/shared-by-me` replaces the older `/shared-access` management page, which now redirects to it. Desktop/mobile navigation and Settings tools link to the dashboard. Files, Folders and Protected links have separate views, cached per account and view/page. Refresh retrieves current permissions and counters without background polling.

The authenticated owner-only endpoint is `GET /cloudence/sharing/shared-by-me?view=files|folders|links&cursor=...`. File/link queries scan at most 101 owner records per request and return up to 100, advancing the cursor even when a file page contains no shares. Folders are bounded by the existing 100-folder limit. Counts and search are explicitly limited to the loaded page; there is no misleading global total. The links view includes full active/expired/revoked history, including legacy links whose files lack the newer protected-link marker.

Direct-file recipients show effective per-person expiration overrides. Folder grants are combined with direct grants: removing a direct recipient cannot remove independent folder access. All current recipient grants are Viewer (view/download); protected-link holders have download-only access. The UI does not offer unsupported editor permissions. Folder access has no expiration until revoked. File menus and the existing folder-sharing editor manage permissions; direct recipient removal and link revocation update caches immediately and roll back with Sonner feedback on error.

Protected-link status considers revocation, expiration, session limit, source-file availability and current Pro Plus entitlement. Owner metadata is allowlisted: no salts, password hashes, raw tokens, ticket/session secrets or storage paths are returned. Existing link URLs cannot be recovered from their hashed IDs; the existing creation dialog shows a new URL once.

`downloads` counts successful protected-link unlock sessions, **not completed file transfers**. It does not identify individual people, and one session can resume without increasing the counter. Ordinary file and folder downloads are not recorded, so those views say so rather than displaying a fabricated zero. No new tracking, authentication or billing behavior is introduced.

Deploy the backend before the frontend. The new endpoint uses existing collections and owner indexes; existing deny-all Firestore client rules remain appropriate. Permission changes re-use existing backend ownership/entitlement checks and do not widen access.
