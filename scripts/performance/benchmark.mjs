import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const backendPackage = path.resolve(root, "../chefu-inc-backend/package.json");
const backendRequire = createRequire(backendPackage);
const puppeteerPath = process.env.PUPPETEER_MODULE
  ? backendRequire.resolve(process.env.PUPPETEER_MODULE)
  : backendRequire.resolve("puppeteer");
const puppeteerModule = await import(pathToFileURL(puppeteerPath).href);
const puppeteer = puppeteerModule.default || puppeteerModule;
const url = process.env.PERF_URL || "https://cloudence.chefu.co.za/";
const runs = Math.max(1, Number.parseInt(process.env.PERF_RUNS || "10", 10));
const output = path.resolve(process.env.PERF_OUTPUT || "PERFORMANCE_RESULTS.json");
const networkProfile = process.env.PERF_NETWORK_PROFILE || "none";
const cpuThrottleRate = Math.max(1, Number(process.env.PERF_CPU_THROTTLE_RATE || 1));
const [width, height] = (process.env.PERF_VIEWPORT || "1365x768")
  .split("x")
  .map(Number);
const networkProfiles = {
  none: null,
  "lab-4g": { latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 },
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function installObservers(page) {
  return page.evaluateOnNewDocument(() => {
    window.__cloudencePerf = { lcpMs: null, cls: 0, longTasksMs: [] };
    const supported = new Set(PerformanceObserver.supportedEntryTypes || []);
    if (supported.has("largest-contentful-paint")) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__cloudencePerf.lcpMs = Math.round(entry.startTime);
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
    }
    if (supported.has("layout-shift")) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) window.__cloudencePerf.cls += entry.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    }
    if (supported.has("longtask")) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__cloudencePerf.longTasksMs.push(Math.round(entry.duration));
        }
      }).observe({ type: "longtask", buffered: true });
    }
  });
}

async function capture(page, run, cacheMode) {
  await sleep(500);
  return page.evaluate(
    ({ run, cacheMode }) => {
      const nav = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource");
      const bytes = (matches) =>
        resources.filter(matches).reduce((sum, entry) => sum + entry.transferSize, 0);
      const paint = performance.getEntriesByType("paint");
      const metric = window.__cloudencePerf || {};
      return {
        run,
        cacheMode,
        finalUrl: location.href,
        ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : null,
        domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
        loadMs: nav ? Math.round(nav.loadEventEnd) : null,
        fcpMs: Math.round(
          paint.find((entry) => entry.name === "first-contentful-paint")?.startTime || 0,
        ) || null,
        lcpMs: metric.lcpMs,
        cls: Number((metric.cls || 0).toFixed(4)),
        longTaskCount: metric.longTasksMs?.length || 0,
        longTaskTotalMs: (metric.longTasksMs || []).reduce((sum, value) => sum + value, 0),
        resourceCount: resources.length,
        jsTransferBytes: bytes((entry) => entry.initiatorType === "script"),
        cssTransferBytes: bytes((entry) => entry.name.includes(".css")),
        imageTransferBytes: bytes((entry) => entry.initiatorType === "img"),
        fontTransferBytes: bytes((entry) => /\.woff2?(?:\?|$)/i.test(entry.name)),
        totalTransferBytes: bytes(() => true),
        apiRequests: resources
          .filter((entry) => /api\.chefu\.co\.za|\/api\//i.test(entry.name))
          .map((entry) => Math.round(entry.duration)),
        slowestResources: resources
          .map((entry) => ({
            file: new URL(entry.name).pathname.split("/").pop()?.slice(0, 100) || entry.name,
            initiatorType: entry.initiatorType,
            durationMs: Math.round(entry.duration),
            transferBytes: entry.transferSize,
          }))
          .sort((a, b) => b.durationMs - a.durationMs)
          .slice(0, 8),
        serviceWorkerControlled: Boolean(navigator.serviceWorker?.controller),
        jsHeapUsedBytes: performance.memory?.usedJSHeapSize ?? null,
      };
    },
    { run, cacheMode },
  );
}

function summarize(samples, key) {
  const values = samples
    .map((sample) => sample[key])
    .filter((value) => typeof value === "number")
    .sort((a, b) => a - b);
  if (!values.length) return { sampleCount: 0, median: null, p95: null, min: null, max: null };
  return {
    sampleCount: values.length,
    median:
      values.length % 2
        ? values[Math.floor(values.length / 2)]
        : (values[values.length / 2 - 1] + values[values.length / 2]) / 2,
    p95: values[Math.ceil(values.length * 0.95) - 1],
    min: values[0],
    max: values[values.length - 1],
  };
}

function summarizeRuns(samples) {
  return Object.fromEntries(
    [
      "ttfbMs",
      "domContentLoadedMs",
      "loadMs",
      "fcpMs",
      "lcpMs",
      "cls",
      "longTaskCount",
      "longTaskTotalMs",
      "resourceCount",
      "jsTransferBytes",
      "cssTransferBytes",
      "imageTransferBytes",
      "fontTransferBytes",
      "totalTransferBytes",
      "jsHeapUsedBytes",
    ].map((key) => [key, summarize(samples, key)]),
  );
}

async function main() {
  const executablePath =
    process.env.PUPPETEER_EXECUTABLE_PATH ||
    [
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    ].find((candidate) => fs.existsSync(candidate)) ||
    puppeteer.executablePath();
  if (!Object.prototype.hasOwnProperty.call(networkProfiles, networkProfile)) {
    throw new Error(`Unknown PERF_NETWORK_PROFILE: ${networkProfile}`);
  }
  const browser = await puppeteer.launch({ executablePath, headless: true });
  const browserVersion = await browser.version();
  const cold = [];
  const warm = [];
  const createPage = async (cacheEnabled) => {
    const page = await browser.newPage();
    await page.setViewport({
      width,
      height,
      isMobile: width <= 480,
      hasTouch: width <= 480,
      deviceScaleFactor: 1,
    });
    await page.setCacheEnabled(cacheEnabled);
    const session = await page.target().createCDPSession();
    if (cpuThrottleRate > 1) {
      await session.send("Emulation.setCPUThrottlingRate", { rate: cpuThrottleRate });
    }
    const network = networkProfiles[networkProfile];
    if (network) {
      await session.send("Network.enable");
      await session.send("Network.emulateNetworkConditions", {
        offline: false,
        ...network,
        connectionType: "cellular4g",
      });
    }
    await installObservers(page);
    return { page, session };
  };

  try {
    for (let index = 0; index < runs; index += 1) {
      const { page, session } = await createPage(false);
      await page.goto(url, { waitUntil: "load", timeout: 60000 });
      cold.push(await capture(page, index + 1, "cache-disabled"));
      await session.detach();
      await page.close();
    }

    const { page, session } = await createPage(true);
    await page.goto(url, { waitUntil: "load", timeout: 60000 });
    await sleep(500);
    for (let index = 0; index < runs; index += 1) {
      await page.reload({ waitUntil: "load", timeout: 60000 });
      warm.push(await capture(page, index + 1, "warm-cache"));
    }
    await session.detach();
    await page.close();
  } finally {
    await browser.close();
  }

  const result = {
    schemaVersion: 1,
    measuredAt: new Date().toISOString(),
    url,
    environment: {
      os: `${os.type()} ${os.release()} ${os.arch()}`,
      cpu: os.cpus()[0]?.model || "unknown",
      browser: browserVersion,
      viewport: { width, height },
      cpuThrottling: `${cpuThrottleRate}x`,
      networkThrottling:
        networkProfile === "none"
          ? "none"
          : `${networkProfile}: 150ms RTT, 1.6Mbps down, 750kbps up`,
      runsPerMode: runs,
      limitations: [
        "No authenticated account or production file dataset is used by this public-page script.",
        "INP requires field data or a defined interaction scenario and is not reported.",
        "Browser heap size is Chromium-specific and is not a substitute for a memory profile.",
      ],
    },
    cold: { samples: cold, summary: summarizeRuns(cold) },
    warm: { samples: warm, summary: summarizeRuns(warm) },
  };

  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`);
  console.log(`Wrote ${output}`);
  console.log(JSON.stringify({ cold: result.cold.summary, warm: result.warm.summary }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
