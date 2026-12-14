import type { Worker as OcrWorker } from "tesseract.js";
import {
  budgetContentPages,
  CONTENT_LIMITS,
  contentFileUrl,
  type ContentBox,
  type ContentPage,
  type IndexableFile,
  type OcrLanguage,
} from "./types";
import { rasterDimensions } from "./image-dimensions";

export type OcrProgress = (progress: number, stage: string) => void;
const canceled = () => new DOMException("Indexing canceled.", "AbortError");
function check(signal: AbortSignal) {
  if (signal.aborted) throw canceled();
}
function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  check(signal);
  return new Promise((resolve, reject) => {
    const abort = () => reject(canceled());
    signal.addEventListener("abort", abort, { once: true });
    promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}
export function createBrowserOcrProcessor() {
  let worker: Promise<OcrWorker> | undefined;
  let report: OcrProgress = () => {};
  let segmentStart = 0;
  let segmentLength = 1;
  let disposed = false;
  async function dispose() {
    disposed = true;
    const current = worker;
    worker = undefined;
    // Do not hold cancellation hostage to a language download completing.
    if (current) current.then((value) => value.terminate()).catch(() => {});
  }
  async function recognize(canvas: HTMLCanvasElement, signal: AbortSignal) {
    check(signal);
    if (disposed) throw canceled();
    if (!worker) {
      report(segmentStart, "Loading English OCR engine");
      const { default: tesseract } = await abortable(
        import("tesseract.js"),
        signal,
      );
      check(signal);
      let rejectStartup: (reason: Error) => void = () => {};
      const startupFailure = new Promise<never>((_resolve, reject) => {
        rejectStartup = reject;
      });
      const initializing = tesseract.createWorker(
        "eng",
        tesseract.OEM.LSTM_ONLY,
        {
          workerPath: "/ocr-assets/tesseract/worker.js",
          corePath: "/ocr-assets/core",
          langPath: "/ocr-assets/lang",
          workerBlobURL: false,
          cacheMethod: "write",
          cachePath: "cloudence-ocr-eng-v1",
          gzip: false,
          logger: (message) => {
            if (!disposed && message.status === "recognizing text")
              report(
                segmentStart + message.progress * segmentLength,
                "Reading text",
              );
            else if (!disposed)
              report(
                segmentStart,
                message.status === "loading language traineddata"
                  ? "Loading English model"
                  : "Preparing OCR worker",
              );
          },
          // Never log recognition data or forward it to analytics.
          errorHandler: () =>
            rejectStartup(
              new Error(
                "The OCR engine could not load. Check your connection and retry.",
              ),
            ),
        },
      );
      worker = Promise.race([initializing, startupFailure]);
      const started = worker;
      started
        .then((value) => {
          if (disposed) return value.terminate();
        })
        .catch(() => {});
    }
    const value = await abortable(worker, signal);
    const { data } = await abortable(
      value.recognize(canvas, {}, { text: true, blocks: true }),
      signal,
    );
    const boxes: ContentBox[] = [];
    for (const block of data.blocks || [])
      for (const paragraph of block.paragraphs || [])
        for (const line of paragraph.lines || [])
          for (const word of line.words || []) {
            if (boxes.length >= CONTENT_LIMITS.boxes) break;
            boxes.push({
              text: word.text.slice(0, 300),
              confidence: word.confidence,
              ...word.bbox,
            });
          }
    return { text: data.text, confidence: data.confidence, boxes };
  }
  async function image(
    file: IndexableFile,
    signal: AbortSignal,
  ): Promise<ContentPage[]> {
    const response = await fetch(contentFileUrl(file.id), {
      credentials: "include",
      cache: "no-store",
      signal,
    });
    if (!response.ok || !response.body)
      throw new Error(
        "Could not read this image. Check your access and retry.",
      );
    if (Number(response.headers.get("content-length")) > CONTENT_LIMITS.bytes)
      throw new Error("Content search supports files up to 20 MB.");
    const chunks: Uint8Array[] = [];
    const reader = response.body.getReader();
    let length = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > CONTENT_LIMITS.bytes)
          throw new Error("Content search supports files up to 20 MB.");
        chunks.push(value);
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    chunks.forEach((chunk) => {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    });
    const dimensions = rasterDimensions(bytes);
    if (
      !dimensions.width ||
      !dimensions.height ||
      dimensions.width * dimensions.height > 40_000_000
    )
      throw new Error(
        "Image resolution is too large. Resize it to under 40 megapixels.",
      );
    const scale = Math.min(
      1,
      2400 / Math.max(dimensions.width, dimensions.height),
    );
    const bitmapPromise = createImageBitmap(new Blob([bytes]), {
      resizeWidth: Math.max(1, Math.round(dimensions.width * scale)),
      resizeHeight: Math.max(1, Math.round(dimensions.height * scale)),
      resizeQuality: "high",
    });
    // A decode cannot be canceled; close a bitmap that resolves after abort.
    bitmapPromise
      .then((bitmap) => {
        if (signal.aborted) bitmap.close();
      })
      .catch(() => {});
    const bitmap = await abortable(bitmapPromise, signal);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    try {
      const context = canvas.getContext("2d");
      if (!context)
        throw new Error("Your browser could not create an image preview.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      return [
        {
          page: 1,
          source: "ocr",
          width: canvas.width,
          height: canvas.height,
          ...(await recognize(canvas, signal)),
        },
      ];
    } finally {
      bitmap.close();
      canvas.width = canvas.height = 0;
    }
  }
  async function pdf(
    file: IndexableFile,
    signal: AbortSignal,
  ): Promise<ContentPage[]> {
    report(0, "Opening PDF");
    const pdfjs = await abortable(import("pdfjs-dist"), signal);
    pdfjs.GlobalWorkerOptions.workerSrc = "/ocr-assets/pdf/pdf.worker.min.mjs";
    check(signal);
    const loading = pdfjs.getDocument({
      url: contentFileUrl(file.id),
      withCredentials: true,
      disableAutoFetch: true,
      disableStream: true,
      rangeChunkSize: 256 * 1024,
      enableXfa: false,
      stopAtErrors: true,
      verbosity: 0,
      canvasMaxAreaInBytes: 24 * 1024 ** 2,
      cMapUrl: "/ocr-assets/pdf/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/ocr-assets/pdf/standard_fonts/",
      wasmUrl: "/ocr-assets/pdf/wasm/",
      maxImageSize: 16_000_000,
    });
    const abort = () => {
      loading.destroy().catch(() => {});
    };
    signal.addEventListener("abort", abort, { once: true });
    try {
      const document = await abortable(loading.promise, signal);
      if (document.numPages > CONTENT_LIMITS.pages)
        throw new Error("Content search supports PDFs with up to 30 pages.");
      const pages: ContentPage[] = [];
      for (let number = 1; number <= document.numPages; number++) {
        check(signal);
        segmentStart = (number - 1) / document.numPages;
        segmentLength = 1 / document.numPages;
        report(segmentStart, `Reading page ${number} of ${document.numPages}`);
        const page = await abortable(document.getPage(number), signal);
        try {
          const layer = await abortable(page.getTextContent(), signal);
          const text = layer.items
            .map((item) =>
              "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
            )
            .join("")
            .trim();
          const base = page.getViewport({ scale: 1 });
          if (text.replace(/\s/g, "").length >= 24) {
            pages.push({
              page: number,
              text,
              source: "text",
              confidence: null,
              width: base.width,
              height: base.height,
              boxes: [],
            });
          } else {
            const viewport = page.getViewport({
              scale: Math.min(2, 2400 / Math.max(base.width, base.height)),
            });
            const canvas = window.document.createElement("canvas");
            canvas.width = Math.max(1, Math.ceil(viewport.width));
            canvas.height = Math.max(1, Math.ceil(viewport.height));
            try {
              const rendering = page.render({
                canvas,
                viewport,
                background: "#ffffff",
              });
              const cancelRender = () => rendering.cancel();
              signal.addEventListener("abort", cancelRender, { once: true });
              try {
                await abortable(rendering.promise, signal);
              } finally {
                signal.removeEventListener("abort", cancelRender);
              }
              pages.push({
                page: number,
                source: "ocr",
                width: canvas.width,
                height: canvas.height,
                ...(await recognize(canvas, signal)),
              });
            } finally {
              canvas.width = canvas.height = 0;
            }
          }
        } finally {
          page.cleanup();
        }
        report(
          number / document.numPages,
          `Read page ${number} of ${document.numPages}`,
        );
        // Yield between pages so input and upload controls get a frame.
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
      return pages;
    } finally {
      signal.removeEventListener("abort", abort);
      await loading.destroy().catch(() => {});
    }
  }
  return {
    dispose,
    async process(
      file: IndexableFile,
      language: OcrLanguage,
      signal: AbortSignal,
      onProgress: OcrProgress,
    ) {
      if (language !== "eng") throw new Error("Only English is supported.");
      if (file.size > CONTENT_LIMITS.bytes)
        throw new Error("Content search supports files up to 20 MB.");
      report = onProgress;
      segmentStart = 0;
      segmentLength = 1;
      const abort = () => {
        dispose();
      };
      signal.addEventListener("abort", abort, { once: true });
      try {
        return budgetContentPages(
          await (file.extension.toLowerCase() === "pdf"
            ? pdf(file, signal)
            : image(file, signal)),
        );
      } finally {
        signal.removeEventListener("abort", abort);
      }
    },
  };
}
