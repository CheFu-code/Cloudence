"use client";

import { useState, type ReactElement } from "react";
import Image from "next/image";
import * as HoverCard from "@animate-ui/react/primitives/radix-ui/hover-card";
import { useImagePreview } from "@/hooks/use-image-preview";

interface ImageHoverPreviewProps {
  src: string;
  name: string;
  version?: string;
  children: ReactElement;
}

// Keep the full image out of the network queue until the user pauses here.
export default function ImageHoverPreview({
  src,
  name,
  version = "",
  children,
}: ImageHoverPreviewProps) {
  const [open, setOpen] = useState(false);
  const preview = useImagePreview(src, version, open);

  return (
    <HoverCard.Root
      open={open}
      openDelay={250}
      closeDelay={100}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen && window.matchMedia("(hover: hover)").matches);
      }}
    >
      <HoverCard.Trigger asChild onDragStart={() => setOpen(false)}>
        {children}
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="right"
          align="center"
          sideOffset={12}
          collisionPadding={16}
          aria-label={`Preview of ${name}`}
          className="pointer-events-none z-[60] w-[min(420px,calc(100vw-32px))] origin-[--radix-hover-card-content-transform-origin] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
        >
          <div className="relative flex h-[min(360px,calc(100dvh-100px))] items-center justify-center overflow-hidden rounded-xl bg-slate-50">
            {preview.failed ? (
              <p className="px-4 text-center text-sm text-slate-500">
                Preview unavailable. Open the file to view it.
              </p>
            ) : open && preview.url ? (
              <Image
                key={preview.url}
                src={preview.url}
                alt={name}
                fill
                sizes="420px"
                unoptimized
                crossOrigin="use-credentials"
                draggable={false}
                className="object-contain"
                onError={preview.fail}
              />
            ) : open ? <p role="status" className="text-xs text-slate-500">Loading preview...</p> : null}
          </div>
          <p className="truncate px-2 pb-1 pt-2 text-xs text-slate-600">
            {name}
          </p>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
