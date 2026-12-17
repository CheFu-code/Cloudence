"use client";

import { useEffect, useState } from "react";
import { MAX_PREVIEW_TEXT_BYTES, type PreviewFile } from "@/lib/file-preview";
import { PreviewStatus } from "./PreviewControls";

export default function TextPreview({ file, retry }: { file: PreviewFile; retry: () => void }) {
  const [result, setResult] = useState<{ text?: string; error?: boolean }>();
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      if ((file.size || 0) > MAX_PREVIEW_TEXT_BYTES) throw new Error("Too large");
      const response = await fetch(file.url, { credentials: "include", cache: "no-store", redirect: "error", signal: controller.signal });
      if (!response.ok || Number(response.headers.get("content-length")) > MAX_PREVIEW_TEXT_BYTES) { await response.body?.cancel(); throw new Error("Unavailable"); }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("Empty response");
      const decoder = new TextDecoder();
      let size = 0;
      let text = "";
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          size += chunk.value.byteLength;
          if (size > MAX_PREVIEW_TEXT_BYTES) { await reader.cancel(); throw new Error("Too large"); }
          text += decoder.decode(chunk.value, { stream: true });
        }
        text += decoder.decode();
      } finally { reader.releaseLock(); }
      if (!controller.signal.aborted) setResult({ text });
    })().catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    return () => controller.abort();
  }, [file.url, file.size]);
  if (result?.error) return <div className="min-h-0 flex-1 bg-[#101820]"><PreviewStatus error retry={retry}>Couldn’t preview this file. Text previews support files up to 1 MB. You can still download the original.</PreviewStatus></div>;
  if (result?.text === undefined) return <div className="min-h-0 flex-1 bg-[#101820]"><PreviewStatus>Opening document…</PreviewStatus></div>;
  return <pre aria-label={file.name} tabIndex={0} className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words bg-white p-4 font-mono text-xs leading-6 text-slate-700 sm:p-6">{result.text || "This file is empty."}</pre>;
}
