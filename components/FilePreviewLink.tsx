"use client";

import type { ComponentProps } from "react";
import type { PreviewFile } from "@/lib/file-preview";
import { useFilePreview } from "./FilePreviewProvider";

type Props = Omit<ComponentProps<"a">, "href"> & { file: PreviewFile | CloudenceFile; page?: number };

export function FilePreviewLink({ file, page, children, onClick, ...props }: Props) {
  const preview = useFilePreview();
  return (
    <a {...props} href={`${file.url}${page && file.extension.toLowerCase() === "pdf" ? `#page=${page}` : ""}`} target="_blank" rel="noopener noreferrer"
      onClick={event => {
        onClick?.(event);
        if (!preview || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || props.download) return;
        if ("pending" in file && file.pending) { event.preventDefault(); return; }
        event.preventDefault();
        preview({ file, page, actionsFile: "isOwner" in file ? file : undefined }, event.currentTarget);
      }}>
      {children}
    </a>
  );
}
