"use client";

import dynamic from "next/dynamic";
import { Download, ExternalLink, File, Loader2, X } from "lucide-react";
import * as Dialog from "@animate-ui/react/primitives/radix-ui/dialog";
import { useState } from "react";
import { filePreviewKind, MAX_PREVIEW_PDF_BYTES, type PreviewRequest } from "@/lib/file-preview";
import { convertFileSize } from "@/lib/utils";
import { usePreviewDownload } from "@/hooks/use-preview-download";
import LazyFileActions from "../LazyFileActions";
import ImagePreview from "./ImagePreview";
import MediaPreview from "./MediaPreview";
import TextPreview from "./TextPreview";
import { previewButton, PreviewStatus } from "./PreviewControls";

const PdfPreview = dynamic(() => import("./PdfPreview"), { ssr: false, loading: () => <div className="min-h-0 flex-1 bg-[#101820]"><PreviewStatus>Opening PDF tools…</PreviewStatus></div> });

type DownloadControls = ReturnType<typeof usePreviewDownload>;

function PreviewBody({ request, downloading, download, retry }: { request: PreviewRequest; retry: () => void } & DownloadControls) {
  const { file } = request;
  const kind = filePreviewKind(file.extension);
  if (kind === "image") return <ImagePreview file={file} retry={retry} />;
  if (kind === "video" || kind === "audio") return <MediaPreview file={file} audio={kind === "audio"} />;
  if (kind === "pdf" && (file.size || 0) <= MAX_PREVIEW_PDF_BYTES) return <PdfPreview file={file} initialPage={request.page} retry={retry} />;
  if (kind === "text") return <TextPreview file={file} retry={retry} />;
  return <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 bg-[#101820] p-5 text-center">
    <span className="flex size-14 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300"><File className="size-6" strokeWidth={1.5} /></span>
    <div className="space-y-1"><p className="text-sm font-medium text-white">{kind === "pdf" ? "This PDF is too large to preview" : "Preview isn’t available for this format"}</p><p className="max-w-xs text-xs leading-5 text-slate-400">{kind === "pdf" ? "PDF previews support files up to 100 MB." : "Download the original to open it in a compatible app."}</p></div>
    <button type="button" disabled={downloading} onClick={download} className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-xs font-medium text-white hover:bg-teal-500 focus-visible:outline focus-visible:outline-teal-300 disabled:opacity-50"><Download className="size-3.5" />{downloading ? "Preparing…" : "Download file"}</button>
  </div>;
}

function PreviewHeader({ request, downloading, download, onActionComplete }: { request: PreviewRequest; onActionComplete: () => void } & DownloadControls) {
  const { file, actionsFile } = request;
  return <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-3 sm:px-4">
    <span aria-hidden="true" className="hidden size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 sm:flex"><File className="size-4" /></span>
    <div className="min-w-0 flex-1">
      <Dialog.Title title={file.name} className="truncate text-xs font-semibold text-slate-900 sm:text-sm">{file.name}</Dialog.Title>
      <Dialog.Description className="mt-0.5 flex gap-1.5 text-[10px] text-slate-500"><span>{file.extension.toUpperCase() || "FILE"}</span>{file.size !== undefined && <><span aria-hidden="true">·</span><span>{convertFileSize(file.size)}</span></>}</Dialog.Description>
    </div>
    <div className="flex shrink-0 items-center gap-0.5">
      <button type="button" title="Download file" aria-label="Download file" disabled={downloading} onClick={download} className={previewButton}>{downloading ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" /> : <Download className="size-4" />}</button>
      <a href={file.url} target="_blank" rel="noopener noreferrer" title="Open original in new tab" aria-label="Open original in new tab" className={previewButton}><ExternalLink className="size-4" /></a>
      {actionsFile && <LazyFileActions file={actionsFile} onActionComplete={onActionComplete} />}
      <span className="mx-1 h-5 w-px bg-slate-200" />
      <Dialog.Close autoFocus aria-label="Close preview" title="Close preview (Esc)" data-ui-sound="close" className={previewButton}><X className="size-4" /></Dialog.Close>
    </div>
  </header>;
}

export default function FilePreviewDialog({ request, open, onOpenChange, restoreFocus, onActionComplete }: { request: PreviewRequest; open: boolean; onOpenChange: (open: boolean) => void; restoreFocus: (event: Event) => void; onActionComplete: () => void }) {
  const [retry, setRetry] = useState(0);
  const download = usePreviewDownload(request.file, open);
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Overlay data-ui-sound-overlay className="fixed inset-0 z-50 bg-slate-950/65" />
      <Dialog.Content onCloseAutoFocus={restoreFocus} className="fixed inset-0 z-50 m-auto flex h-dvh w-full flex-col overflow-hidden border-slate-200 bg-white shadow-2xl outline-none sm:h-[calc(100dvh-3rem)] sm:max-h-[960px] sm:w-[calc(100%-3rem)] sm:max-w-6xl sm:rounded-2xl sm:border">
        <PreviewHeader request={request} {...download} onActionComplete={onActionComplete} />
        {open && <div className="contents" key={`${request.file.$id}:${request.file.$updatedAt || ""}:${retry}`}><PreviewBody request={request} {...download} retry={() => setRetry(value => value + 1)} /></div>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
