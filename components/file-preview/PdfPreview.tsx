"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePreviewViewport } from "@/hooks/use-preview-viewport";
import { previewPage, previewZoom, type PreviewFile } from "@/lib/file-preview";
import { PreviewButton, PreviewStatus, ZoomControls } from "./PreviewControls";

export default function PdfPreview({ file, initialPage, retry }: { file: PreviewFile; initialPage?: number; retry: () => void }) {
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState(false);
  const [rendering, setRendering] = useState(true);
  const [pageText, setPageText] = useState("");
  const viewport = usePreviewViewport();
  const surface = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let loading: ReturnType<typeof import("pdfjs-dist")["getDocument"]> | undefined;
    (async () => {
      const pdfjs = await import("pdfjs-dist");
      if (!active) return;
      pdfjs.GlobalWorkerOptions.workerSrc = "/ocr-assets/pdf/pdf.worker.min.mjs";
      loading = pdfjs.getDocument({
        url: file.url, withCredentials: true,
        disableAutoFetch: true, disableStream: true, rangeChunkSize: 256 * 1024,
        enableXfa: false, verbosity: 0,
        canvasMaxAreaInBytes: 24 * 1024 ** 2, maxImageSize: 16_000_000,
        cMapUrl: "/ocr-assets/pdf/cmaps/", cMapPacked: true,
        standardFontDataUrl: "/ocr-assets/pdf/standard_fonts/", wasmUrl: "/ocr-assets/pdf/wasm/",
      });
      const pdf = await loading.promise;
      if (!active) return;
      setPage(previewPage(initialPage, pdf.numPages));
      setDocument(pdf);
    })().catch(() => { if (active) setError(true); });
    return () => { active = false; loading?.destroy().catch(() => undefined); };
  }, [file.url, initialPage]);

  useEffect(() => {
    if (!document || !viewport.width || !viewport.height) return;
    let active = true;
    let task: RenderTask | undefined;
    const canvas = window.document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const node = surface.current;
    setRendering(true);
    setPageText("");
    (async () => {
      const selected = await document.getPage(page);
      if (!active) return;
      try {
        const base = selected.getViewport({ scale: 1 });
        const fit = Math.min(viewport.width / base.width, viewport.height / base.height);
        const display = selected.getViewport({ scale: fit * zoom });
        // A single visible page, bounded raster resolution even on high-DPI phones.
        const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4_000_000 / (display.width * display.height)));
        const raster = selected.getViewport({ scale: fit * zoom * ratio });
        canvas.width = Math.max(1, Math.ceil(raster.width));
        canvas.height = Math.max(1, Math.ceil(raster.height));
        canvas.style.width = `${Math.ceil(display.width)}px`;
        canvas.style.height = `${Math.ceil(display.height)}px`;
        canvas.className = "block max-w-none shrink-0 bg-white shadow-md";
        task = selected.render({ canvas, viewport: raster, background: "#ffffff" });
        await task.promise;
        if (!active) return;
        node?.replaceChildren(canvas);
        setRendering(false);
        const content = await selected.getTextContent();
        if (active) setPageText(content.items.map(item => "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "").join("").slice(0, 100_000));
      } finally { selected.cleanup(); }
    })().catch(() => { if (active) setError(true); });
    return () => {
      active = false;
      task?.cancel();
      // Release the backing buffer after cancellation has settled.
      (task?.promise.catch(() => undefined) || Promise.resolve()).then(() => { canvas.width = canvas.height = 0; });
      node?.replaceChildren();
    };
  }, [document, page, zoom, viewport.width, viewport.height]);

  const go = (next: number) => {
    if (!document) return;
    setPage(previewPage(next, document.numPages));
    viewport.ref.current?.scrollTo(0, 0);
  };

  return <>
    <div ref={viewport.ref} className="relative min-h-0 flex-1 overflow-auto overscroll-contain bg-[#101820]" aria-label={`PDF preview, page ${page}`}>
      {error ? <PreviewStatus error retry={retry}>Couldn’t open this PDF. It may be password-protected, unavailable, or damaged. You can download the original to open it in another app.</PreviewStatus> : <>
        {(rendering || !document) && <div className="pointer-events-none absolute inset-0 z-10"><PreviewStatus>{document ? `Rendering page ${page}…` : "Opening PDF…"}</PreviewStatus></div>}
        <div className="grid min-h-full min-w-full place-items-center p-4"><div ref={surface} role="img" aria-label={`Page ${page} of ${document?.numPages || "PDF"}`} /></div>
        <p className="sr-only">{pageText}</p>
      </>}
    </div>
    <footer className="flex min-h-12 shrink-0 flex-wrap items-center justify-center gap-x-2 border-t border-slate-200 bg-white p-1" style={{ paddingBottom: "max(4px, env(safe-area-inset-bottom))" }}>
      <div className="flex items-center gap-0.5" role="group" aria-label="PDF pages">
        <PreviewButton label="Previous page" disabled={!document || page === 1} onClick={() => go(page - 1)}><ChevronLeft className="size-4" /></PreviewButton>
        <form key={page} className="flex items-center gap-1 text-[11px] tabular-nums text-slate-600" onSubmit={event => {
          event.preventDefault();
          go(Number(new FormData(event.currentTarget).get("page")));
        }}>
          <input aria-label="Page number" name="page" type="number" min={1} max={document?.numPages || 1} defaultValue={page} disabled={!document} className="h-7 w-10 rounded border border-slate-200 bg-white px-1 text-center outline-none focus-visible:ring-2 focus-visible:ring-teal-600" />
          <span className="whitespace-nowrap" aria-live="polite">/ {document?.numPages || "–"}</span>
        </form>
        <PreviewButton label="Next page" disabled={!document || page === document.numPages} onClick={() => go(page + 1)}><ChevronRight className="size-4" /></PreviewButton>
      </div>
      <ZoomControls zoom={zoom} onZoom={value => setZoom(previewZoom(value))} />
    </footer>
  </>;
}
