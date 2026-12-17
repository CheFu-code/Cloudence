"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { getFileDownloadUrl } from "@/lib/actions/file.actions";
import type { PreviewFile } from "@/lib/file-preview";

export function usePreviewDownload(file: PreviewFile, enabled: boolean) {
  const active = useRef(false);
  const generation = useRef(0);
  const busy = useRef(false);
  const [downloading, setDownloading] = useState(false);
  useEffect(() => {
    active.current = enabled;
    const version = ++generation.current;
    busy.current = false;
    setDownloading(false);
    return () => { active.current = false; generation.current = version + 1; };
  }, [file.$id, enabled]);
  const download = async () => {
    if (busy.current || !active.current) return;
    const operation = generation.current;
    busy.current = true;
    setDownloading(true);
    try {
      const result = await getFileDownloadUrl(file.$id);
      if (!active.current || operation !== generation.current) return;
      if ("error" in result || !result.downloadUrl) throw new Error("error" in result ? String(result.error) : "Please try again.");
      const anchor = document.createElement("a");
      anchor.href = result.downloadUrl;
      anchor.download = file.name;
      anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      toast.success("Download started", { description: file.name });
    } catch (error) {
      if (active.current && operation === generation.current) toast.error("Download failed", { description: error instanceof Error ? error.message : "Please try again." });
    } finally {
      if (operation === generation.current) {
        busy.current = false;
        if (active.current) setDownloading(false);
      }
    }
  };
  return { downloading, download };
}
