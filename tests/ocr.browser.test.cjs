const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { createRequire } = require("node:module");
const { test } = require("node:test");
const ts = require("typescript");
const { createCanvas } = require("@napi-rs/canvas");
const root = path.resolve(__dirname, "..");
const puppeteer = process.env.PUPPETEER_MODULE
  ? require(process.env.PUPPETEER_MODULE)
  : createRequire(path.resolve(root, "../chefu-inc-backend/package.json"))(
      "puppeteer",
    );

function makePdf({ text, image, pages = 1 }) {
  const objects = [],
    add = (content) => {
      objects.push(Buffer.isBuffer(content) ? content : Buffer.from(content));
      return objects.length;
    };
  const catalog = add(""),
    pageTree = add(""),
    font = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const imageId = image
    ? add(
        Buffer.concat([
          Buffer.from(
            `<< /Type /XObject /Subtype /Image /Width 1200 /Height 240 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`,
          ),
          image,
          Buffer.from("\nendstream"),
        ]),
      )
    : null;
  const ids = [];
  for (let i = 0; i < pages; i++) {
    const commands = text
      ? `BT /F1 24 Tf 30 100 Td (${text} page ${i + 1}) Tj ET`
      : "q 600 0 0 120 0 0 cm /Im0 Do Q";
    const contentId = add(
      `<< /Length ${commands.length} >>\nstream\n${commands}\nendstream`,
    );
    ids.push(
      add(
        `<< /Type /Page /Parent ${pageTree} 0 R /MediaBox [0 0 600 120] /Resources << /Font << /F1 ${font} 0 R >> ${imageId ? `/XObject << /Im0 ${imageId} 0 R >>` : ""} >> /Contents ${contentId} 0 R >>`,
      ),
    );
  }
  objects[catalog - 1] = Buffer.from(
    `<< /Type /Catalog /Pages ${pageTree} 0 R >>`,
  );
  objects[pageTree - 1] = Buffer.from(
    `<< /Type /Pages /Count ${pages} /Kids [${ids.map((id) => `${id} 0 R`).join(" ")}] >>`,
  );
  const output = [Buffer.from("%PDF-1.4\n")],
    offsets = [0];
  let length = output[0].length;
  objects.forEach((object, i) => {
    offsets.push(length);
    const part = Buffer.concat([
      Buffer.from(`${i + 1} 0 obj\n`),
      object,
      Buffer.from("\nendobj\n"),
    ]);
    output.push(part);
    length += part.length;
  });
  output.push(
    Buffer.from(
      `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets
        .slice(1)
        .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
        .join(
          "",
        )}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF`,
    ),
  );
  return Buffer.concat(output);
}

test(
  "real browser workers recognize images/screenshots and mixed multi-page PDFs, with cancellation and retry",
  { timeout: 180000 },
  async () => {
    const canvas = createCanvas(1200, 240),
      context = canvas.getContext("2d");
    context.fillStyle = "white";
    context.fillRect(0, 0, 1200, 240);
    context.fillStyle = "black";
    context.font = "52px Arial";
    context.fillText("Cloudence invoice ALPHA 2026", 45, 130);
    const blank = createCanvas(400, 200);
    blank.getContext("2d").fillStyle = "white";
    blank.getContext("2d").fillRect(0, 0, 400, 200);
    const fixtures = {
      screenshot: { extension: "png", bytes: canvas.toBuffer("image/png") },
      photo: { extension: "jpg", bytes: canvas.toBuffer("image/jpeg") },
      webp: { extension: "webp", bytes: canvas.toBuffer("image/webp") },
      scanned: {
        extension: "pdf",
        bytes: makePdf({ image: canvas.toBuffer("image/jpeg"), pages: 2 }),
      },
      selectable: {
        extension: "pdf",
        bytes: makePdf({
          text: "Cloudence selectable invoice ALPHA 2026",
          pages: 2,
        }),
      },
      oversized: {
        extension: "pdf",
        bytes: makePdf({
          text: "Cloudence page count limit document",
          pages: 31,
        }),
      },
      poor: { extension: "png", bytes: blank.toBuffer("image/png") },
      invalid: { extension: "png", bytes: Buffer.from("not an image") },
    };
    const requested = [],
      external = [],
      errors = [];
    let origin,
      failModel = false,
      modelDownloads = 0;
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, origin);
      requested.push(url.pathname);
      if (url.pathname === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }
      if (url.pathname.endsWith("/eng.traineddata")) {
        if (failModel) {
          res.writeHead(503);
          res.end();
          return;
        }
        modelDownloads++;
      }

      const sendFile = (file) => {
        if (!fs.existsSync(file)) {
          res.writeHead(404);
          res.end();
          return;
        }
        res.setHeader(
          "Content-Type",
          file.endsWith(".wasm")
            ? "application/wasm"
            : file.endsWith(".gz")
              ? "application/octet-stream"
              : "text/javascript",
        );
        fs.createReadStream(file).pipe(res);
      };
      if (url.pathname === "/") {
        res.setHeader("Content-Type", "text/html");
        res.end(
          '<!doctype html><script type="importmap">{"imports":{"tesseract.js":"/modules/tesseract.esm.min.js","pdfjs-dist":"/modules/pdf.mjs"}}</script>',
        );
        return;
      }
      if (url.pathname.startsWith("/ocr-assets/")) {
        sendFile(path.join(root, "public", url.pathname));
        return;
      }
      if (url.pathname === "/modules/tesseract.esm.min.js") {
        sendFile(
          path.join(
            root,
            "node_modules/tesseract.js/dist/tesseract.esm.min.js",
          ),
        );
        return;
      }
      if (url.pathname === "/modules/pdf.mjs") {
        sendFile(path.join(root, "node_modules/pdfjs-dist/build/pdf.mjs"));
        return;
      }
      if (url.pathname.startsWith("/engine/")) {
        const name = path.basename(url.pathname).replace(/\.js$/, "");
        if (
          !["browser-processor", "types", "image-dimensions"].includes(name)
        ) {
          res.writeHead(404);
          res.end();
          return;
        }
        const code = ts
          .transpileModule(
            fs.readFileSync(path.join(root, "lib/ocr", `${name}.ts`), "utf8"),
            {
              compilerOptions: {
                module: ts.ModuleKind.ESNext,
                target: ts.ScriptTarget.ES2022,
              },
            },
          )
          .outputText.replaceAll(
            "process.env.NEXT_PUBLIC_API_BASE_URL",
            JSON.stringify(origin),
          );
        res.setHeader("Content-Type", "text/javascript");
        res.end(code);
        return;
      }
      const id = url.pathname.match(
        /^\/cloudence\/files\/([^/]+)\/content$/,
      )?.[1];
      const file = fixtures[id];
      if (file) {
        res.setHeader(
          "Content-Type",
          file.extension === "pdf"
            ? "application/pdf"
            : `image/${file.extension === "jpg" ? "jpeg" : file.extension}`,
        );
        res.setHeader("Content-Length", file.bytes.length);
        res.end(file.bytes);
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
    let browser;
    try {
      const executablePath =
        process.env.PUPPETEER_EXECUTABLE_PATH ||
        [
          "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
          "C:/Program Files/Google/Chrome/Application/chrome.exe",
        ].find((file) => fs.existsSync(file)) ||
        puppeteer.executablePath();
      browser = await puppeteer.launch({ executablePath, headless: true });
      const page = await browser.newPage();
      page.on("pageerror", (error) =>
        errors.push(error.stack || error.message),
      );

      page.on("request", (request) => {
        if (
          !request.url().startsWith(origin) &&
          !request.url().startsWith("blob:") &&
          !request.url().startsWith("data:")
        )
          external.push(request.url());
      });
      await page.goto(origin);
      await page.evaluate(async () => {
        window.engineModule = await import("/engine/browser-processor");
        window.engine = window.engineModule.createBrowserOcrProcessor();
      });
      const processFile = (id) =>
        page.evaluate(
          async (file) => {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 45_000);
            try {
              const result = await window.engine.process(
                file,
                "eng",
                controller.signal,
                (_progress, stage) => {
                  window.lastStage = stage;
                },
              );
              return {
                text: result.pages.map((page) => page.text).join(" "),
                sources: result.pages.map((page) => page.source),
                confidence: result.pages[0].confidence,
                boxes: result.pages[0].boxes.length,
              };
            } finally {
              clearTimeout(timer);
            }
          },
          {
            id,
            name: `${id}.${fixtures[id].extension}`,
            extension: fixtures[id].extension,
            size: fixtures[id].bytes.length,
          },
        );
      const selectable = await processFile("selectable");
      assert.match(selectable.text, /selectable invoice ALPHA 2026/);
      assert.deepEqual(selectable.sources, ["text", "text"]);
      assert.ok(
        !requested.some(
          (value) =>
            value.includes("/tesseract/") ||
            value.includes("/core/") ||
            value.includes("/lang/"),
        ),
        "text-layer PDFs never initialize OCR",
      );
      failModel = true;
      await assert.rejects(
        processFile("screenshot"),
        /OCR engine could not load/,
      );
      failModel = false;
      await page.evaluate(async () => {
        await window.engine.dispose();
        window.engine = window.engineModule.createBrowserOcrProcessor();
      });
      for (const id of ["screenshot", "photo", "webp", "scanned"]) {
        const result = await processFile(id);
        assert.match(result.text, /ALPHA\s+2026/i, `${id} OCR`);
        assert.ok(result.confidence > 50);
        assert.ok(result.boxes > 0);
        if (id === "scanned") assert.deepEqual(result.sources, ["ocr", "ocr"]);
      }
      assert.equal(
        modelDownloads,
        1,
        "one successful English model download for the reused worker",
      );
      const poor = await processFile("poor");
      assert.equal(poor.text.trim(), "");
      await assert.rejects(processFile("oversized"), /30 pages/);
      await assert.rejects(processFile("invalid"), /could not be decoded/);
      const canceled = await page.evaluate(
        async (file) => {
          const controller = new AbortController();
          const promise = window.engine.process(
            file,
            "eng",
            controller.signal,
            () => {
              controller.abort();
            },
          );
          try {
            await promise;
            return false;
          } catch (error) {
            return error.name === "AbortError";
          }
        },
        {
          id: "scanned",
          extension: "pdf",
          size: fixtures.scanned.bytes.length,
        },
      );
      assert.equal(canceled, true);
      await page.evaluate(async () => {
        await window.engine.dispose();
        window.engine = window.engineModule.createBrowserOcrProcessor();
      });
      assert.match(
        (await processFile("screenshot")).text,
        /ALPHA\s+2026/i,
        "fresh worker retries successfully after cancellation",
      );
      await page.evaluate(() => window.engine.dispose());
      assert.deepEqual(
        external,
        [],
        "no document data or models go to third-party hosts",
      );
      assert.deepEqual(errors, []);
    } catch (error) {
      console.log(
        "OCR fixture requests:",
        requested.filter((value) => !value.startsWith("/engine/")),
      );
      console.log("Browser errors:", errors);
      throw error;
    } finally {
      if (browser) await browser.close();
      await new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      });
    }
  },
);
