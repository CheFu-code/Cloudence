# Architecture and performance audit — 16 December 2026

## Scope and constraints

Reviewed the 200 TypeScript/TSX modules present at baseline under `app`, `components`, `hooks`, and `lib` (205 files including other asset types), including all 95 original `use client` declarations, route/layout composition, client import paths, session forwarding, Server Actions, workspace caches, uploads, OCR, sharing, and expensive dependencies. Also inspected middleware, Next/Tailwind/TypeScript configuration, root Sentry instrumentation, existing tests, and performance tooling. A concurrent server-compatible `WorkspaceLink` addition brings the final source inventory to 201 modules. This is a source and local production audit, not a production traffic profile or a NestJS/Firestore penetration test.

Kept the existing UI, classes, animations, authentication architecture, backend permission enforcement, billing rules, storage schemas, and cache freshness policies. No dependencies, paid services, database queries, polling, or realtime listeners were added. Concurrent user edits to the navbar, sidebar, workspace navigation, and ignore configuration were preserved.

## Implemented changes

| Area | Files | Change |
| --- | --- | --- |
| Workspace routing | `components/WorkspaceContent.tsx` | Use a readable route switch while retaining eager persistent views. Cached data must remain usable on first-time offline navigation without fetching another JavaScript chunk. Existing expensive action dialogs and OCR remain lazy. |
| Private serialization | `lib/cloudence-file.ts` | Explicitly project nested owner fields; filter recipient entries; validate file type and finite nonnegative size. Future backend owner fields cannot silently reach rendered props or persisted browser metadata. |
| Server boundary | `lib/session-headers.ts` | Add `server-only` to the module that reads HttpOnly cookies and forwards CSRF provenance. Client import mistakes now fail the Next.js build. |
| Entitlement payload | `lib/server-workspace-entitlement.ts`, `app/(root)/pricing/page.tsx` | Pass only plan/expiry to client context. Pricing reuses the layout's request-memoized entitlement rather than repeating the usage-reader path. Errors still fail closed for feature gates. |
| Entitlement hydration | `components/WorkspacePlanProvider.tsx`, `app/(root)/layout.tsx` | Pass a server timestamp so initial server/client feature gates agree. Keep a stable memoized context value and update on expiry, with bounded timers and cleanup. Backend authorization remains authoritative. |
| Account-scoped search state | `hooks/use-file-search.ts`, `hooks/use-content-search.ts` | Associate results with their account and hide mismatched results synchronously, before passive cleanup runs. Filename search restarts on account changes; late responses are ignored. Content results are also hidden immediately when the feature is unavailable. |
| Pending uploads | `hooks/use-file-uploader.ts` | Recheck mounted/account state after plan lookup, before processing/transfer, and before notifying OCR. A stale plan response cannot start an upload after unmount or a known workspace account change. No extra authorization request is added; upload authorization remains on the backend. |
| File library | `components/FileLibraryManager.tsx` | Keep the business logic in a local `useFileLibrary` hook in the same file. Key private form/link state by account, file and mode. Ignore stale reads, prevent overlapping mutations with a synchronous ref guard, skip post-close reloads, and avoid opening a previous account's download response. Restore, delete, revoke and file-input handlers leave JSX. Existing optimistic rollback and fresh download authorization remain. |
| Sharing model | `lib/shared-by-me.ts`, `components/SharedByMeView.tsx` | Build only the selected tab's rows. Index folder/file relationships with maps and compute recipients once per visible file. Move filtering, statuses, empty-state copy and refresh/dialog handlers out of JSX. Preserve independent direct/folder access, expiry and unavailable-link semantics. |
| Folder sorting | `lib/folder-view.ts`, `components/FolderBrowser.tsx` | Integrate pin priority into one sort using a set, instead of sorting twice and repeatedly scanning the pin array inside comparisons. Preserve secondary ordering and input immutability. |
| File-list derivations | `components/TypeFileView.tsx` | Calculate the heading and shown-size total once per render, outside JSX. |
| View preferences | `hooks/use-file-view.ts` | Persist explicit view changes and initialize a missing preference once; avoid rewriting an already-loaded preference on mount. Remove one state value and one effect; blocked localStorage no longer breaks the file view. Keep responsive defaults, local sorting and history behavior. |
| Landing demo | `hooks/use-workspace-demo.ts`, `components/landing/WorkspaceDemoClient.tsx` | Hoist navigation configuration, derive document presence once, and move menu/navigation/rename/invite/copy handlers into the existing hook. Clean up and replace toast/copy timers so an older action cannot dismiss newer feedback. The demo remains simulated and preserves its text and timing. |
| Presentational boundaries | `components/shared-access/SharedAccessEmptyState.tsx`, `components/shared-access/SharedAccessFileList.tsx` | Remove two unnecessary declarations from noninteractive templates. Interactive descendants keep their own boundaries. |
| Request validation | `app/api/workspace/route.ts` | Parse untrusted file-query JSON through a named validator and construct a narrow DTO before calling the existing authenticated readers. Keep account validation, query limits, and private/no-store response headers. |
| Audit tooling | `scripts/performance/architecture-audit.mjs` | Inventory directives/hooks; trace local runtime client imports while respecting type-only imports and Server Actions; report paths reaching server-only modules; measure manifest JS byte/gzip totals without a new package. |
| Regression coverage | `tests/architecture.test.cjs`, `tests/bookmarks.test.cjs`, `tests/file-actions.test.cjs`, `tests/request-efficiency.test.cjs`, `tests/upload-actions.test.cjs`, `tests/workspace-reads.test.cjs` | Add targeted privacy/lifecycle/query/preference regressions and update existing fixtures for the current store and component contracts. |
| Browser fixtures | `tests/folders.browser.test.cjs`, `tests/workspace.browser.test.cjs`, `tests/workspace-interactions.browser.test.cjs` | Correct stale labels and popup targeting; wait for interactive controls and allow cold server/navigation startup without relaxing action assertions. |
| Verification configuration/report | `tsconfig.json`, `docs/architecture-audit.md` | Remove the transient baseline build-type include, retain verification-build types, and record the audit, boundary decisions and measured results. |

The original client boundary count is **95**; the result is **93**. This count is not a hydration or bundle-size metric. A template imported by a Client Component still joins that client graph after its redundant declaration is removed. Existing static landing sections, pages and layouts were already Server Components and remain so.

## Security and cache review

- `getCurrentUser` and backend cookie authentication stay in place. The development fixture remains development-only; production builds use the real session path.
- Protected Server Actions remain independently callable backend adapters. The backend still checks authentication, ownership, grants, quotas and plan permissions; client feature flags never authorize an operation.
- Server workspace caching still validates the session before cache hits and partitions entries by account plus session digest. Cookies are resolved outside the cached loader. Mutation tags remain account-scoped.
- Browser metadata, cross-tab invalidation, account changes, optimistic transactions and preview leases retain their existing isolation. Auth failures and uncertain mutation outcomes continue to reconcile conservatively.
- Download/version/ZIP/protected-link authorization stays live. Private bytes do not enter a public Next image cache. Cached thumbnails reuse already-authorized tab memory; no public image cache was introduced.
- OCR remains local and lazy, with a bounded queue and shared backend index. Upload hashing, duplicate preflight, scan enforcement and upload limits were not bypassed.

The import audit checks local runtime import paths, including dynamic imports, but does not prove that arbitrary third-party packages or future runtime reflection are safe. The production build is the additional Next.js boundary check.

Sentry tracing/replay rates and privacy masking were reviewed and retained; replay already loads lazily. Changing observability coverage or discarding mandatory session checks to reduce the shared bundle or request count was excluded.

## Measurements and verification

Manifest totals include the root layout, authenticated layout where applicable, and page entry; files are deduplicated and individually gzipped with Node's default gzip settings. They exclude on-demand chunks and any dynamic SSR preload not listed by that manifest.

| Route entry | Baseline gzip bytes | Result gzip bytes | Difference |
| --- | ---: | ---: | ---: |
| `/` | 262,669 | 262,859 | +190 |
| `/dashboard` | 395,834 | 386,786 | -9,048 |
| `/documents` | 395,832 | 386,784 | -9,048 |
| `/shared-by-me` | 395,831 | 386,783 | -9,048 |

These are reproducible build-artifact totals, not browser transfer sizes. The production build completed on Next.js 15.5.25; its route summary reported 164 kB of shared first-load JavaScript. The source audit found 201 TypeScript/TSX modules, 93 client directives, 143 client-reachable modules, and zero local `server-only` import violations.

The bundle deltas compare the complete before/after source snapshots and should not be attributed to the prefetch policy alone; changing link prefetch behavior does not itself split application JavaScript.

Validation results:

- `npx tsc --noEmit`: passed.
- `npm run build`: passed; lint/type checks and static page generation completed. Warnings remain.
- `npm run lint`: passed with warnings, including Tailwind ordering/shorthand and unused-variable warnings.
- `node --test tests/architecture.test.cjs`: 8/8 passed.
- `npm run test:file-actions`: 72/72 passed.
- `npm run test:ocr`: 4/4 passed.
- `npm run test:seo`: 5/5 passed after the production build.
- `npm run test:cache:browser`: 1/1 passed.
- `npm run test:interactions:browser`: 1/1 passed. Its synthetic run used 100 files and 4x CPU throttling; it reported p95 frame interval 300 ms and 4 long frames. There is no pre-change browser run to compare.
- `npm run test:folders:browser`: failed when it attempted to click the per-file action button while `report.pdf` was still in its optimistic saving state. `LazyFileActions` intentionally withholds that button while a file is pending; the test does not wait for the move to settle before looking for it.

No before/after browser navigation latency, TTFB, LCP, INP, CLS, transferred-byte, request-count, memory, or Firestore billing measurements were available. The framework prefetch request count and any resulting infrastructure-cost reduction therefore remain unquantified.

## Cost and remaining tradeoffs

- No new endpoints, database queries, polling or routine same-account metadata fetches were introduced. Sharing and folder improvements are browser calculations. Account changes intentionally re-load authorized search results. Closed dialogs skip unnecessary reloads and stale uploads stop before transfer. Reusing entitlements removes a duplicate application-reader invocation; existing Next caching may already have avoided its upstream request, so no fixed saved-read count is claimed.
- A route-splitting experiment reduced manifest gzip bytes by about 9 KB, but required additional chunks for first-time navigation. The final implementation retains eager persistent views to preserve instant cached/offline navigation. Heavy optional actions and OCR retain their existing lazy boundaries. No sweep of all routes/files is prefetched.
- Large client components such as file selection, drag/drop and uploads are interactive by design. Removing their directive without changing their import boundary would not make them Server Components.
- Root motion, sounds, toast infrastructure, Radix/Animate UI primitives, stateful providers, browser hooks, OCR, and error boundaries retain required client execution. Static children composed through a provider are still server-rendered where imported by the server.
- Generated UI scaffolding is retained to avoid removing installed building blocks or changing feature behavior. Existing Tailwind class-order/shorthand lint warnings are cosmetic follow-up work, not a reason to rewrite unrelated UI.
- Private cache TTLs, permissions freshness and explicit refresh behavior are unchanged. Optimizing authorization checks away would trade security for cost and was deliberately excluded.
- No production latency, React render-count, bundle execution time, Firestore billing or real-user Web Vitals improvement is claimed without traffic measurements. Check those after deploying with representative accounts, datasets and devices.

## Navigation prefetch policy

The installed framework is Next.js 15.5.25. Its native `Link` prefetch may request an RSC payload; a route can execute server code before a user clicks it. Because the authenticated root layout is force-dynamic, validates the user and loads workspace entitlement, automatic or hover-triggered prefetching across the private workspace could duplicate authenticated API or Firestore-backed reads. No private route is speculatively prefetched.

| Route(s) | Strategy | Cost/risk basis |
| --- | --- | --- |
| `/terms`, `/privacy` | Next.js framework-default automatic prefetch | Static legal content; no workspace API, session lookup or Firestore query. |
| `/` | On-demand | The landing page personalizes its navbar, hero and plans with `getCurrentUser()`. Links back to it do not prefetch. |
| `/sign-in`, `/sign-up` | On-demand document navigation | These routes redirect to the account app; landing links are ordinary anchors rather than speculative Next links. |
| `/dashboard`, `/documents`, `/images`, `/media`, `/others`, `/starred`, `/pinned-folders`, `/shared-with-me`, `/shared-by-me` | On-demand through `WorkspaceLink` | The authenticated shell is dynamic; listing data is read from the account-scoped browser cache/API only when the view is entered. |
| `/settings`, `/account`, `/pricing`, `/shared-access` | On-demand through `WorkspaceLink` | The shell performs session/entitlement work; account and pricing also resolve user/plan data, while shared access redirects to a data-backed view. |
| `/trash`, `/storage-health`, `/insights` | On-demand through `WorkspaceLink` | Server-rendered readers fetch report/list data; storage health and insights are especially unsuitable for speculative rendering. |
| Folder destinations, page cursors and query variants | On-demand through `WorkspaceLink` | Avoid speculative list reads for folders, cursors and changing query parameters. |

`WorkspaceLink` centralizes the conservative policy for authenticated UI links. Public static legal-document links retain framework-default prefetch. Public landing navigation uses document links or stays on the current route. No hover timers or manual `router.prefetch()` calls were added: Next.js does not expose a shell-only guarantee for these dynamic routes, so intent prefetching could still pay for server work. Existing persistent layouts, account-scoped browser caching, in-flight request deduplication and eagerly available cached views remain the navigation reuse strategy. `router.push`/`replace` calls are user-initiated URL or mutation flows, not speculative reads; no `router.prefetch()` call exists.

This avoids automatic speculative RSC requests to private destinations, but does not reduce reads needed after an actual navigation or prove a numerical Firestore-cost reduction. The browser cache remains account/session scoped and authorization remains server-enforced.

No custom connection/device monitor was added: only small, static legal routes retain automatic prefetch, while authenticated destinations are disabled. Those legal links use Next.js's native behavior; Data Saver handling for App Router prefetch is not explicitly verified here.

All temporary servers and headless browsers started by these checks were stopped. Changes were not committed, pushed or deployed by this task.

## Framework references

The boundary choices follow Next.js's [server/client composition guidance](https://nextjs.org/docs/app/getting-started/server-and-client-components) and [client entry-point guidance](https://nextjs.org/docs/app/api-reference/directives/use-client). Existing session-bound cache behavior was checked against the installed version's [Next.js 15 cache API](https://nextjs.org/docs/15/app/api-reference/functions/unstable_cache) and [data-security guidance](https://nextjs.org/docs/15/app/guides/data-security).


## Final verification and build measurements

Installed versions: Next.js 15.5.25 and the existing React 19 RC. Dependencies and lockfiles are unchanged by this refactor. The final retained-view build keeps the original navigation behavior.

| Manifest route entry | Baseline gzip bytes | Final gzip bytes | Change |
| --- | ---: | ---: | ---: |
| `/` | 262,669 | 262,791 | +122 |
| `/dashboard` | 395,834 | 396,172 | +338 |
| `/documents` | 395,832 | 396,170 | +338 |
| `/shared-by-me` | 395,831 | 396,169 | +338 |

Final manifest sizes are effectively unchanged (growth below 0.1%). No client-JavaScript reduction or measured speed-up is claimed for the final build. The material improvements are less repeated lookup/sort work, safer lifecycle handling, smaller entitlement props and avoiding obsolete async work. These measurements include concurrent working-tree edits; they do not isolate the refactor's causal contribution. On-demand chunks and runtime transfer timings are excluded as described above.

| Check | Result |
| --- | --- |
| Standalone TypeScript check | Passed; production builds also perform type checking. |
| Full ESLint over app/components/hooks/lib and audit tool | Passed: zero errors, 308 style/shorthand/unused warnings. Hooks/lib/audit-tool lint is clean. |
| Non-browser suite | Passed: 122/122 in the final consolidated run, including account changes, stale responses, upload cancellation, DTO projection, cache isolation, optimistic rollback and malformed query rejection. |
| Browser and SEO suites | Passed: all 11 unique browser/SEO cases across the suite and focused reruns, including real OCR workers, consent, responsive/keyboard homepage, private-image optimizer denial, SEO/social images, cache navigation/reload/offline/reconnect, optimistic updates/reduced motion and full desktop/mobile folder organization. |
| Final production build | Passed: `npm run build` with `.next-verify`, including compilation, lint, types, static generation and build tracing. |
| Runtime client import audit | Zero paths to guarded server-only modules; Server Action references are treated separately. |
| Git whitespace check | Passed. |

Test-maintenance changes: the bookmark-store mock now includes the existing storage-update API; library tests account for the keyed client state; the folder browser fixture uses the current ?Move to? labels for single and bulk actions and supplies usage/bookmark responses. Cold navigation and the folder fixture?s server startup get 60-second test budgets. Folder actions explicitly wait for enabled/rendered controls and target the active popup with real clicks instead of accidentally clicking identically named background links; the existing 10?15-second interaction budgets and optimistic-response assertions are unchanged. This is not a performance SLA or evidence of production latency.

Reproduce measurements with `node scripts/performance/architecture-audit.mjs .next-verify`. Production checks use `CLOUDENCE_BUILD_DIR=.next-verify`; the baseline used `.next-audit-before`. The temporary baseline type include was removed from `tsconfig.json` after verification builds.


## Complete client-boundary decisions

All 95 original declarations are listed. Retaining a browser hook directive documents and protects its client contract; deleting a declaration from an imported hook would not remove that hook from its consumer's bundle. Error boundaries and library-backed primitives remain client entry points.

| Original file | Decision | Reason |
| --- | --- | --- |
| `app/(root)/error.tsx` | Retained | Next.js error boundary: client recovery and Sentry error reporting. |
| `app/error.tsx` | Retained | Next.js error boundary: client recovery and Sentry error reporting. |
| `app/global-error.tsx` | Retained | Next.js error boundary: client recovery and Sentry error reporting. |
| `components/ActionDropdown.tsx` | Retained | Client state, context or browser lifecycle via `useState`, `useRef`, `useWorkspaceFeatures`, `useBookmarks`, `useFileActions`, `useEffect`. |
| `components/AppMotionProvider.tsx` | Retained | Animate UI context provider; server-rendered children are composed through its slot. |
| `components/BookmarkProvider.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useCallback`, `useWorkspaceQuery`, `useRef`, `useState`, `useToast`, `useContext`. |
| `components/CachedDashboard.tsx` | Retained | Client state, context or browser lifecycle via `useCachedDashboard`. |
| `components/ContentIndexProvider.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceFeatures`, `useToast`, `useState`, `useRef`, `useCallback`, `useEffect`, `useMemo`, `useContext`. |
| `components/ContentSearchPanel.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceFeatures`, `useContentIndex`, `useContentSearch`. |
| `components/FileLibraryManager.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceFeatures`, `useToast`, `useState`, `useCallback`, `useEffect`. |
| `components/FileSelectionToolbar.tsx` | Retained | Client state, context or browser lifecycle via `useState`. |
| `components/FileStarButton.tsx` | Retained | Client state, context or browser lifecycle via `useBookmarks`. |
| `components/FileUploader.tsx` | Retained | Client state, context or browser lifecycle via `useTempoTransition`, `useShouldReduceMotion`, `useFileUploader`. |
| `components/FolderBrowser.tsx` | Retained | Client state, context or browser lifecycle via `useBookmarks`, `useZipDownload`, `useFolders`, `useSearchParams`, `useState`, `useMemo`. |
| `components/FolderEditor.tsx` | Retained | Controlled dialogs, form submissions and input callbacks. |
| `components/folders/FolderGrid.tsx` | Retained | Client state, context or browser lifecycle via `useId`, `useFolderOrder`, `useSensors`, `useSensor`. |
| `components/folders/SortableFolderCard.tsx` | Retained | Client state, context or browser lifecycle via `useSortable`. |
| `components/ImageHoverPreview.tsx` | Retained | Client state, context or browser lifecycle via `useState`, `useImagePreview`. |
| `components/landing/CloudScene.tsx` | Retained | Client state, context or browser lifecycle via `useTempoTransition`, `useRef`, `useState`, `useInView`, `useEffect`. |
| `components/landing/LandingClarity.tsx` | Retained | Client state, context or browser lifecycle via `useState`, `useEffect`. |
| `components/landing/LandingMobileMenu.tsx` | Retained | Client state, context or browser lifecycle via `useState`, `useRef`, `useTempoTransition`, `useEffect`. |
| `components/landing/LandingUploadButton.tsx` | Retained | Client-only dynamic uploader integration. |
| `components/landing/WorkspaceDemoClient.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceDemo`. |
| `components/LazyFileActions.tsx` | Retained | Client state, context or browser lifecycle via `useState`, `useFileContextMenu`. |
| `components/LogoutButton.tsx` | Retained | Client state, context or browser lifecycle via `useLogout`. |
| `components/MobileMenuShell.tsx` | Retained | Client state, context or browser lifecycle via `useState`. |
| `components/NavLinkPending.tsx` | Retained | Client state, context or browser lifecycle via `useLinkStatus`. |
| `components/PinnedFoldersView.tsx` | Retained | Client state, context or browser lifecycle via `useBookmarks`, `useState`. |
| `components/PresenceSurface.tsx` | Retained | Client state, context or browser lifecycle via `useIsPresent`, `useRef`, `useCallback`, `useImperativeHandle`, `useLayoutEffect`. |
| `components/Search.tsx` | Retained | Client state, context or browser lifecycle via `useState`, `useRef`, `useContentIndex`, `useSearchHistory`, `useFileSearch`, `useTempoTransition`, `useCallback`. |
| `components/SectionFileView.tsx` | Retained | Client state, context or browser lifecycle via `useSectionFiles`. |
| `components/SelectableFileCard.tsx` | Retained | Checkbox, file-menu and native drag event handlers. |
| `components/SettingsTools.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceFeatures`. |
| `components/shared-access/SharedAccessEmptyState.tsx` | Removed | Pure presentation; interactive descendants retain their own boundaries. |
| `components/shared-access/SharedAccessFileList.tsx` | Removed | Pure presentation; interactive descendants retain their own boundaries. |
| `components/shared-access/SharedAccessToolbar.tsx` | Retained | Controlled search input and clear action. |
| `components/shared-by-me/SharedFileThumbnail.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useState`, `useEffect`. |
| `components/shared-by-me/SharingRecipients.tsx` | Retained | Client state, context or browser lifecycle via `useState`, `useId`. |
| `components/SharedAccessList.tsx` | Retained | Client state, context or browser lifecycle via `useSharedAccess`. |
| `components/SharedByMeView.tsx` | Retained | Client state, context or browser lifecycle via `useSearchParams`, `useSharedByMe`, `useState`. |
| `components/SharedWithMeView.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useSearchParams`, `useCallback`, `useWorkspaceQuery`, `useZipDownload`, `useState`, `useFileView`. |
| `components/SidebarTip.tsx` | Retained | Client state, context or browser lifecycle via `useState`, `useEffect`. |
| `components/Sort.tsx` | Retained | Client state, context or browser lifecycle via `usePathname`, `useRouter`, `useSearchParams`. |
| `components/SoundToggle.tsx` | Retained | Client state, context or browser lifecycle via `useSyncExternalStore`. |
| `components/StarredFilesView.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useSearchParams`, `useCallback`, `useWorkspaceQuery`, `useBookmarks`, `useRef`, `useTempoTransition`. |
| `components/StorageHealthView.tsx` | Retained | Client state, context or browser lifecycle via `useRouter`. |
| `components/TrashList.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceFeatures`, `useState`, `useToast`. |
| `components/TypeFileView.tsx` | Retained | Client state, context or browser lifecycle via `useFileView`, `useMemo`, `useFileSelection`, `useFileDragDrop`, `useRef`, `useTempoTransition`, `useCallback`. |
| `components/ui/alert-dialog.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/button.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/chart.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/dialog.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/dropdown-menu.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/form.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/input-otp.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/label.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/select.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/separator.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/sheet.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/sonner.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ui/tooltip.tsx` | Retained | Interactive library primitive/context or forwarded client ref; retain the component boundary. |
| `components/ViewToggle.tsx` | Retained | Interactive view-selection buttons. |
| `components/WorkspaceCacheProvider.tsx` | Retained | Client state, context or browser lifecycle via `useRef`, `useEffect`, `useLayoutEffect`, `useContext`. |
| `components/WorkspaceContent.tsx` | Retained | Client state, context or browser lifecycle via `usePathname`, `useSearchParams`. |
| `components/WorkspaceFileDrop.tsx` | Retained | Client state, context or browser lifecycle via `useWorkspaceFileDrop`, `useTempoTransition`. |
| `components/WorkspaceNav.tsx` | Retained | Client state, context or browser lifecycle via `usePathname`, `useSearchParams`, `useBookmarks`. |
| `components/WorkspaceNavHighlight.tsx` | Retained | Client state, context or browser lifecycle via `useRef`, `useState`, `useShouldReduceMotion`, `useTempoTransition`, `useEffect`. |
| `components/WorkspacePlanProvider.tsx` | Retained | Client state, context or browser lifecycle via `useState`, `useEffect`, `useContext`. |
| `components/WorkspaceQueryState.tsx` | Retained | Interactive refresh control. |
| `components/WorkspaceSounds.tsx` | Retained | Client state, context or browser lifecycle via `useEffect`. |
| `components/WorkspaceUploadLink.tsx` | Retained | Client state, context or browser lifecycle via `useToast`. |
| `hooks/use-cached-dashboard.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useCallback`, `useWorkspaceQuery`. |
| `hooks/use-content-search.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceFeatures`, `useContentIndex`, `useWorkspaceAccount`, `useDebounce`, `useState`, `useRef`, `useEffect`, `useCallback`. |
| `hooks/use-file-actions.ts` | Retained | Client state, context or browser lifecycle via `useState`, `useToast`, `usePathname`. |
| `hooks/use-file-context-menu.ts` | Retained | Client state, context or browser lifecycle via `useRef`, `useState`, `useEffect`. |
| `hooks/use-file-drag-drop.ts` | Retained | Client state, context or browser lifecycle via `useRef`, `useCallback`, `useEffect`. |
| `hooks/use-file-search.ts` | Retained | Client state, context or browser lifecycle via `useSearchParams`, `useState`, `useRouter`, `usePathname`, `useDebounce`, `useEffect`. |
| `hooks/use-file-selection.ts` | Retained | Client state, context or browser lifecycle via `useState`, `usePathname`, `useToast`, `useZipDownload`, `useEffect`, `useMemo`, `useCallback`. |
| `hooks/use-file-uploader.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceFeatures`, `useToast`, `useState`, `useRef`, `useEffect`, `useCallback`, `useDropzone`. |
| `hooks/use-file-view.ts` | Retained | Client state, context or browser lifecycle via `useState`, `useEffect`, `useMemo`. |
| `hooks/use-folder-order.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useState`, `useEffect`. |
| `hooks/use-folder-sharing.ts` | Retained | Client state, context or browser lifecycle via `useState`, `useRef`, `useToast`. |
| `hooks/use-folders.ts` | Retained | Client state, context or browser lifecycle via `useState`, `useRef`, `useRouter`, `useSearchParams`, `useToast`. |
| `hooks/use-image-preview.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useState`, `useEffect`. |
| `hooks/use-logout.ts` | Retained | Client state, context or browser lifecycle via `useState`, `useToast`. |
| `hooks/use-search-history.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useState`, `useEffect`, `useCallback`. |
| `hooks/use-section-files.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useCallback`, `useWorkspaceQuery`. |
| `hooks/use-shared-access.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useMemo`, `useCallback`, `useWorkspaceQuery`, `useState`. |
| `hooks/use-shared-by-me.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useCallback`, `useWorkspaceQuery`, `useRef`, `useState`, `useToast`. |
| `hooks/use-toast.ts` | Retained | Browser Sonner adapter; callable toast functions are client operations. |
| `hooks/use-workspace-demo.ts` | Retained | Client state, context or browser lifecycle via `useState`. |
| `hooks/use-workspace-file-drop.ts` | Retained | Client state, context or browser lifecycle via `useState`, `useToast`, `useEffect`. |
| `hooks/use-workspace-query.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useCallback`, `useSyncExternalStore`, `useState`, `useEffect`. |
| `hooks/use-zip-download.ts` | Retained | Client state, context or browser lifecycle via `useWorkspaceAccount`, `useRef`, `useState`, `useToast`. |
| `lib/client-api.ts` | Retained | Browser upload/XHR, cancellation and credentialed client requests. |
