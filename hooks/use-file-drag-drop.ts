"use client";

import { useCallback, useEffect, useRef } from "react";
import type { DragEvent, HTMLAttributes } from "react";
import { endFileDrag, readFileDrag, startFileDrag } from "@/lib/file-drag";
import { canMoveFile } from "@/lib/folder-view";

export type FileDropTargets = {
  getDropProps: (id: string, pending?: boolean) => HTMLAttributes<HTMLElement>;
};

export function useFileDragDrop({
  section,
  files,
  selected,
  busy,
  onMove,
  onSelect,
}: {
  section: string;
  files: CloudenceFile[];
  selected: string[];
  busy: boolean;
  onMove: (destination: string, ids?: string[]) => Promise<void>;
  onSelect: (id: string) => void;
}) {
  const source = useRef<HTMLElement | null>(null);
  const onDragEnd = useCallback(() => {
    source.current?.removeAttribute("data-dragging");
    source.current = null;
    document
      .querySelectorAll("[data-file-drop-over]")
      .forEach((node) => node.removeAttribute("data-file-drop-over"));
    endFileDrag();
  }, []);
  useEffect(() => {
    window.addEventListener("dragend", onDragEnd);
    return () => {
      window.removeEventListener("dragend", onDragEnd);
      onDragEnd();
    };
  }, [onDragEnd, section]);
  const onDragStart = useCallback(
    (event: DragEvent<HTMLElement>, id: string) => {
      const file = files.find((item) => item.$id === id);
      const dragging = selected.includes(id)
        ? files.filter((item) => selected.includes(item.$id))
        : file
          ? [file]
          : [];
      if (
        busy ||
        !dragging.length ||
        dragging.some((item) => item.pending) ||
        (event.target instanceof Element &&
          event.target.closest("button,input"))
      ) {
        event.preventDefault();
        return;
      }
      if (!selected.includes(id)) onSelect(id);
      startFileDrag(event.dataTransfer, {
        section,
        ids: dragging.map((item) => item.$id),
      });
      event.dataTransfer.setDragImage(event.currentTarget, 20, 20);
      source.current = event.currentTarget;
      source.current.setAttribute("data-dragging", "true");
    },
    [files, selected, busy, section, onSelect],
  );
  const getDropProps = (
    id: string,
    pending = false,
  ): HTMLAttributes<HTMLElement> => {
    const eligible = (event: DragEvent<HTMLElement>) => {
      const drag = readFileDrag(event.dataTransfer);
      return !busy &&
        !pending &&
        drag?.section === section &&
        files.some(
          (file) => drag.ids.includes(file.$id) && canMoveFile(file, id),
        )
        ? drag
        : null;
    };
    return {
      onDragOver: (event) => {
        if (!readFileDrag(event.dataTransfer)) return;
        const drag = eligible(event);
        event.dataTransfer.dropEffect = drag ? "move" : "none";
        if (!drag) return;
        event.preventDefault();
        if (!event.currentTarget.hasAttribute("data-file-drop-over"))
          event.currentTarget.setAttribute("data-file-drop-over", "true");
      },
      onDragLeave: (event) => {
        if (
          !(event.relatedTarget instanceof Node) ||
          !event.currentTarget.contains(event.relatedTarget)
        )
          event.currentTarget.removeAttribute("data-file-drop-over");
      },
      onDrop: (event) => {
        const drag = eligible(event);
        if (!drag) return;
        event.preventDefault();
        event.stopPropagation();
        onDragEnd();
        onMove(id, drag.ids);
      },
    };
  };
  return { onDragStart, onDragEnd, getDropProps };
}
