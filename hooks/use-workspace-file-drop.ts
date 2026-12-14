"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { isFileUploadDrag } from "@/lib/file-drag";
import { uploadDroppedFiles } from "@/lib/workspace-upload";

export function useWorkspaceFileDrop() {
  const [destination, setDestination] = useState<string | null>(null);
  const { toast } = useToast();
  useEffect(() => {
    let depth = 0;
    let target: HTMLElement | null = null;
    let label: string | null = null;
    const reset = () => {
      depth = 0;
      target?.removeAttribute("data-upload-over");
      target = null;
      label = null;
      setDestination(null);
    };
    const findTarget = (event: DragEvent) =>
      event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-folder-drop-id]")
        : null;
    const highlight = (event: DragEvent) => {
      const next = findTarget(event);
      if (next !== target) {
        target?.removeAttribute("data-upload-over");
        target = next;
        if (target?.dataset.folderDropDisabled !== "true")
          target?.setAttribute("data-upload-over", "true");
      }
      const nextLabel =
        next?.dataset.folderDropName ||
        (new URL(window.location.href).searchParams.has("folder")
          ? "this folder"
          : "your workspace");
      if (label !== nextLabel) {
        label = nextLabel;
        setDestination(nextLabel);
      }
    };
    const enter = (event: DragEvent) => {
      if (!isFileUploadDrag(event.dataTransfer)) return;
      event.preventDefault();
      depth++;
      highlight(event);
    };
    const over = (event: DragEvent) => {
      if (!isFileUploadDrag(event.dataTransfer)) return;
      event.preventDefault();
      if (event.dataTransfer)
        event.dataTransfer.dropEffect =
          findTarget(event)?.dataset.folderDropDisabled === "true"
            ? "none"
            : "copy";
      highlight(event);
    };
    const leave = (event: DragEvent) => {
      if (!isFileUploadDrag(event.dataTransfer)) return;
      if (--depth <= 0 || !event.relatedTarget) reset();
    };
    const drop = async (event: DragEvent) => {
      if (!isFileUploadDrag(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation(); // One upload queue, even when dropped on the header's dropzone.
      const folder = findTarget(event);
      reset();
      if (folder?.dataset.folderDropDisabled === "true") {
        toast({
          title: "This folder is still saving",
          description: "Wait a moment, then drop the files again.",
        });
        return;
      }
      const items = Array.from(event.dataTransfer?.items || []);
      if (items.some((item) => item.webkitGetAsEntry?.()?.isDirectory)) {
        toast({
          title: "Please drop files, not folders",
          description:
            "Open the folder on your computer and select the files inside.",
          variant: "destructive",
        });
        return;
      }
      const files = Array.from(event.dataTransfer?.files || []);
      if (!files.length) return;
      const url = new URL(window.location.href);
      try {
        const result = await uploadDroppedFiles(files, {
          folderId: folder
            ? folder.dataset.folderDropId || null
            : url.searchParams.get("folder"),
          section:
            folder?.dataset.folderDropSection || url.pathname.split("/")[1],
        });
        if (result !== "started")
          toast({
            title:
              result === "busy"
                ? "An upload is already in progress"
                : "Uploader is not ready",
            description: "Wait a moment and try dropping the files again.",
          });
      } catch {
        toast({
          title: "Could not start upload",
          description: "Please try again.",
          variant: "destructive",
        });
      }
    };
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") reset();
    };
    window.addEventListener("dragenter", enter, true);
    window.addEventListener("dragover", over, true);
    window.addEventListener("dragleave", leave, true);
    window.addEventListener("drop", drop, true);
    window.addEventListener("dragend", reset);
    window.addEventListener("blur", reset);
    window.addEventListener("keydown", cancel);
    return () => {
      window.removeEventListener("dragenter", enter, true);
      window.removeEventListener("dragover", over, true);
      window.removeEventListener("dragleave", leave, true);
      window.removeEventListener("drop", drop, true);
      window.removeEventListener("dragend", reset);
      window.removeEventListener("blur", reset);
      window.removeEventListener("keydown", cancel);
      target?.removeAttribute("data-upload-over");
    };
  }, [toast]);
  return destination;
}
