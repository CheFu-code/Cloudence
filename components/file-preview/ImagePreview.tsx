"use client";

import { useState } from "react";
import { useImagePreview } from "@/hooks/use-image-preview";
import { usePreviewViewport } from "@/hooks/use-preview-viewport";
import { previewZoom, type PreviewFile } from "@/lib/file-preview";
import { PreviewStatus, ZoomControls } from "./PreviewControls";

export default function ImagePreview({ file, retry }: { file: PreviewFile; retry: () => void }) {
  const image = useImagePreview(file.url, file.$updatedAt || "", true);
  const viewport = usePreviewViewport();
  const [natural, setNatural] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const turned = rotation % 180 !== 0;
  const width = turned ? natural.height : natural.width;
  const height = turned ? natural.width : natural.height;
  const fit = width && height ? Math.min(1, viewport.width / width, viewport.height / height) : 0;
  const scale = fit * zoom;

  return <>
    <div ref={viewport.ref} className="relative min-h-0 flex-1 overflow-auto overscroll-contain bg-[#101820]">
      {image.failed ? <PreviewStatus error retry={retry}>Couldn’t load this image. You may be offline or no longer have access.</PreviewStatus> : <>
        {(!image.url || !natural.width) && <div className="absolute inset-0"><PreviewStatus>Loading image…</PreviewStatus></div>}
        {image.url && <div className="grid min-h-full min-w-full place-items-center p-4">
          <div className="relative shrink-0" style={{ width: width * scale, height: height * scale }}>
            {/* Native image uses the existing private blob cache, with no optimizer request. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt={file.name} draggable={false} crossOrigin={image.url.startsWith("blob:") || image.url.startsWith("data:") ? undefined : "use-credentials"}
              className="absolute left-1/2 top-1/2 max-w-none select-none rounded-sm"
              style={{ width: natural.width * scale, height: natural.height * scale, opacity: natural.width ? 1 : 0, transform: `translate(-50%, -50%) rotate(${rotation}deg)` }}
              onLoad={event => setNatural({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} onError={image.fail} />
          </div>
        </div>}
      </>}
    </div>
    <footer className="flex min-h-12 shrink-0 items-center justify-center border-t border-slate-200 bg-white px-2 py-1" style={{ paddingBottom: "max(4px, env(safe-area-inset-bottom))" }}>
      <ZoomControls zoom={zoom} onZoom={value => setZoom(previewZoom(value))} onRotate={() => setRotation(value => (value + 90) % 360)} />
    </footer>
  </>;
}
