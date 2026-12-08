# Cloudence Web performance report

## Status

The Replay-loading optimization is implemented and built locally, but has **not**
been deployed. No production deployment was requested or performed. The
available measurements cover the public landing page, not an authenticated
workspace or a production file dataset; they are not sufficient for a complete
production performance sign-off.

## Findings and change

The Sentry Replay integration was statically included and initialized with the
shared client bundle. It is now dynamically imported after `load`, scheduled
with `requestIdleCallback` (3-second timeout) or a 1-second fallback. Replay's
sampling, text/input masking, and media blocking settings are unchanged. This
moves Replay code and initialization off the critical initial bundle, at the
cost of delaying the start of replay capture until the browser is idle.

Next.js build output for the homepage changed from **220 KB to 183 KB** of
first-load JavaScript (−37 KB, −16.8%); shared first-load JavaScript changed
from **202 KB to 164 KB** (−38 KB, −18.8%). These are build-reported bundle
sizes. On the faster desktop run, the browser benchmark also saw the deferred
chunk during its post-load observation window, so total JavaScript transfer
there was not reduced. The mobile cold run did not finish loading that chunk in
the same window and showed the expected reduction.

## Matched local before/after results

Each local build was measured with 10 cold-cache and 10 warm-cache page loads.
The before/after runs used the same Windows machine (11th Gen Intel Core i5),
Edge 158, viewport, local production server, and benchmark script. Values below
are medians unless marked p95.

| Metric | Desktop before | Desktop after | Mobile before | Mobile after |
|---|---:|---:|---:|---:|
| Cold LCP | 804 ms | 758 ms | 2,758 ms | 2,584 ms |
| Cold LCP p95 | 2,040 ms | 1,420 ms | 7,620 ms | 5,924 ms |
| Cold FCP | 552 ms | 758 ms | 2,570 ms | 2,584 ms |
| Cold FCP p95 | 1,840 ms | 984 ms | 4,604 ms | 5,924 ms |
| Cold load event | 880 ms | 996 ms | 8,137 ms | 5,002 ms |
| Cold load event p95 | 2,377 ms | 1,627 ms | 11,049 ms | 8,744 ms |
| Cold JavaScript transfer | 334,015 B | 334,521 B | 333,415 B | 294,476 B |
| Cold total transfer | 403,346 B | 403,975 B | 386,519 B | 347,676 B |
| Cold observed long-task duration | 490 ms | 602 ms | 3,972 ms | 1,341 ms |

Mobile used a 390×844 viewport, 4× CPU throttling, and a synthetic lab network
profile of 150 ms RTT, 1.6 Mbps download, and 750 Kbps upload. Compared with the
local mobile baseline, cold JavaScript transfer fell by **38,939 B (11.7%)**,
total transfer fell by **38,843 B (10.1%)**, median load-event time fell by
**3.14 s (38.5%)**, median LCP fell by **174 ms (6.3%)**, and observed
long-task duration fell by **2.63 s (66.2%)**. Mobile cold LCP p95 fell by
**1.70 s (22.3%)**. Mobile median LCP remains slightly above the 2.5-second
“good” guideline, and its p95 remains high.

Desktop results are mixed: median cold LCP improved by 46 ms and p95 by 620 ms,
but median FCP was 206 ms slower, median load-event time was 116 ms slower, and
observed long-task duration increased. Warm desktop median FCP/LCP improved
from 424 ms to 176 ms. These lab results have run-to-run variability; they do
not support claiming a consistent desktop cold-load improvement.

Warm mobile median LCP improved from 1,034 ms to 654 ms, but its p95 changed
from 5,420 ms to 5,484 ms; warm load-event p95 changed from 6,639 ms to
9,933 ms. Cold mobile FCP p95 also regressed from 4,604 ms to 5,924 ms even
though cold LCP p95 improved. These tails are material and prevent treating
the median gains as a uniform improvement.

`longTaskTotalMs` is the sum of observed long-task durations through the
benchmark's 500 ms post-load observation window. It is **not** Total Blocking
Time (TBT). Warm-cache transfer sizes can be zero or very small because
resources are served from the browser cache; this is not evidence that the
resources were not loaded. CLS was zero in these page runs.

## Live production baseline

The public, logged-out production homepage was measured separately on the same
desktop browser with 10 cold and 10 warm runs and no CPU or network throttling.
Cold median FCP/LCP was **1.72 s**, with p95 **16.92 s**; median load-event time
was **3.24 s**, with p95 **24.23 s**. Cold JavaScript transfer median was
**345,637 B**. The long tail warrants investigation, but the available trace
does not identify a definitive cause.

This live baseline cannot be directly compared with the post-change local
build. The optimization has not been deployed, and no credentials were used to
measure production workspace routes.

## Measurement limits and remaining work

- The benchmark records navigation timing, FCP/LCP, CLS, resource transfer,
  long tasks, and Chromium heap size. It does not produce Lighthouse scores,
  field INP, valid TBT, or a full memory profile.
- The mobile profile is synthetic, not a measured carrier connection. No
  authenticated dashboard, folder navigation, file preview/download, upload,
  sharing flow, or large 100/1,000/10,000-file dataset was benchmarked.
- Source inspection found authenticated workspace data is fetched client-side
  after hydration, and the root layout performs user and entitlement lookups
  sequentially. Their contribution has not been established by an
  authenticated trace; they were not changed based on speculation.
- Backend/API/database timings, query counts, indexes, and cache behavior need
  measurement with an authorized test account and production-like data before
  further server-side changes are justified. This report does not include a
  verified backend source or database trace.
- No `.github/workflows` CI pipeline was present to extend. A repeatable
  `npm run perf:benchmark` command is available, but there is no automated
  timing budget; volatile lab timing thresholds should not be added without a
  stable CI browser runner.

## Validation

- `npm run build`: passed after the Replay change. A pre-existing
  `SortableFolderCard` event-listener type error in staged folder work was
  corrected with typed React event wrappers so the build could complete.
- `npx tsc --noEmit` and focused ESLint checks for the changed instrumentation
  and benchmark script: passed.
- `npm run test:file-actions`: 44 passed.
- `npm run test:seo`: 5 passed.
- `npm run test:cache:browser`: failed before exercising cache flows because its
  readiness helper waits for a `Refresh` button that is not present in the
  current app UI.
- `npm run test:folders:browser`: failed because it waits for `New folder`,
  while the current UI action is labelled `Create new folder`.

The two browser-test failures are stale UI expectations, not changes made by
the Replay optimization. They should be corrected and rerun before relying on
those tests as regression gates.

`npm install` reported 24 dependency audit findings (9 moderate, 12 high,
3 critical); no audit remediation was attempted as part of this performance
change.

## Changed files and operational notes

- `instrumentation-client.ts`: defer Sentry Replay loading.
- `package.json` and `package-lock.json`: declare the existing Sentry browser
  package directly and add the benchmark command. No new environment variables
  or database migrations are required.
- `components/folders/SortableFolderCard.tsx`: type-safe event forwarding
  needed for the build.
- `scripts/performance/benchmark.mjs`: repeatable Puppeteer benchmark.
- `PERFORMANCE_BASELINE.json`: live public-page baseline.
- `PERFORMANCE_BASELINE_LOCAL.json` and
  `PERFORMANCE_BASELINE_MOBILE.json`: matched local pre-change baselines.
- `PERFORMANCE_RESULTS.json` and `PERFORMANCE_RESULTS_MOBILE.json`: local
  post-change results.

To repeat the mobile run in PowerShell, start the optimized production build
locally, then set `PERF_URL` to its URL and run:

```powershell
$env:PERF_URL='http://127.0.0.1:3111/'
$env:PERF_RUNS='10'
$env:PERF_OUTPUT='PERFORMANCE_RESULTS_MOBILE.json'
$env:PERF_VIEWPORT='390x844'
$env:PERF_NETWORK_PROFILE='lab-4g'
$env:PERF_CPU_THROTTLE_RATE='4'
npm run perf:benchmark
```

The script uses Puppeteer from the sibling `chefu-inc-backend` dependency tree
in this workspace. Set `PUPPETEER_MODULE` to an installed Puppeteer module
location when running outside this workspace.

There are no migrations or cache-schema changes to roll back. If a deployment
is later made and causes regressions, roll back that deployment through the
normal hosting release mechanism, or restore the previous eager Replay setup in
`instrumentation-client.ts`. No production deployment has occurred in this
task.
