"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones } from "lucide-react";
import type { PreviewFile } from "@/lib/file-preview";
import { PreviewStatus } from "./PreviewControls";

export default function MediaPreview({ file, audio }: { file: PreviewFile; audio: boolean }) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [ready, setReady] = useState(false);
  const media = useRef<HTMLMediaElement | null>(null);
  useEffect(() => {
    const element = media.current;
    return () => {
      if (!element) return;
      element.pause();
      element.removeAttribute("src");
      element.load();
    };
  }, [retry, failed]);
  const Tag = audio ? "audio" : "video";
  return <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-auto bg-[#101820] p-4">
    {failed ? <PreviewStatus error retry={() => { setFailed(false); setReady(false); setRetry(value => value + 1); }}>This media couldn’t play. Check your connection or download the file to play it in a compatible app.</PreviewStatus> : <>
      {!ready && !audio && <div className="pointer-events-none absolute inset-0"><PreviewStatus>Loading video…</PreviewStatus></div>}
      {audio && <div className="flex flex-col items-center gap-3 text-slate-300"><span className="flex size-16 items-center justify-center rounded-2xl border border-white/10 bg-white/5"><Headphones className="size-7" strokeWidth={1.5} /></span><p className="text-xs">Audio preview</p></div>}
      <Tag key={retry} ref={element => { media.current = element; }} src={file.url} controls playsInline preload="metadata" crossOrigin="use-credentials" aria-label={file.name}
        className={audio ? "w-full max-w-md" : "max-h-full min-h-0 w-full object-contain"} onLoadedMetadata={() => setReady(true)} onError={() => setFailed(true)} />
    </>}
  </div>;
}
