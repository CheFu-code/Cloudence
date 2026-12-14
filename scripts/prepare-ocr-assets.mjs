import { cp, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const target = path.join(root, "public/ocr-assets");
const packageRoot = (name) =>
  path.dirname(require.resolve(`${name}/package.json`));
await mkdir(target, { recursive: true });
const tesseract = packageRoot("tesseract.js");
const core = packageRoot("tesseract.js-core");
const pdf = packageRoot("pdfjs-dist");
const english = packageRoot("@tesseract.js-data/eng");
for (const dir of ["tesseract", "core", "lang", "pdf"])
  await mkdir(path.join(target, dir), { recursive: true });
await cp(
  path.join(tesseract, "dist/worker.min.js"),
  path.join(target, "tesseract/worker.min.js"),
);
// Tesseract may leave its initialization promise pending after a language error.
// Release that worker's WASM memory even when initialization never returns a handle.
await writeFile(
  path.join(target, "tesseract/worker.js"),
  `const send = self.postMessage.bind(self);
self.postMessage = (message, ...args) => {
  send(message, ...args);
  if (message.status === 'reject' && ['load', 'loadLanguage', 'initialize'].includes(message.action)) self.close();
};
importScripts('./worker.min.js');
`,
);
for (const name of await readdir(core)) {
  if (
    name.startsWith("tesseract-core") &&
    (name.endsWith(".wasm") || name.endsWith(".wasm.js"))
  )
    await cp(path.join(core, name), path.join(target, "core", name));
}
// Prepare once at build time: browsers need no extra gzip implementation for models.
await writeFile(
  path.join(target, "lang/eng.traineddata"),
  gunzipSync(
    await readFile(path.join(english, "4.0.0_best_int/eng.traineddata.gz")),
  ),
);
await cp(
  path.join(pdf, "build/pdf.worker.min.mjs"),
  path.join(target, "pdf/pdf.worker.min.mjs"),
);
for (const name of ["cmaps", "standard_fonts", "wasm"])
  await cp(path.join(pdf, name), path.join(target, "pdf", name), {
    recursive: true,
  });
// Retain upstream notices with the browser-distributed assets.
await cp(
  path.join(tesseract, "LICENSE.md"),
  path.join(target, "tesseract/LICENSE.md"),
);
await cp(path.join(core, "LICENSE"), path.join(target, "core/LICENSE"));
await cp(path.join(pdf, "LICENSE"), path.join(target, "pdf/LICENSE"));
console.log("Prepared local OCR workers, PDF assets and English model.");
