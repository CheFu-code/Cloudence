"use client";

import { useEffect, useRef, useState } from "react";
import { playSound, unlockSounds } from "@/lib/interaction-sounds";

export type FileMenuPoint = { x: number; y: number };

export function useFileContextMenu(disabled: boolean) {
  const surface = useRef<HTMLSpanElement>(null);
  const [request, setRequest] = useState<FileMenuPoint>();
  useEffect(() => {
    if (disabled) return;
    const card = surface.current?.closest<HTMLElement>("[data-file-id]");
    if (!card) return;
    const open = (event: MouseEvent) => {
      if (event.defaultPrevented || event.shiftKey || !(event.target instanceof Element) ||
        event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      if (event.clientX === 0 && event.clientY === 0) {
        const bounds = card.getBoundingClientRect();
        setRequest({ x: bounds.left + bounds.width / 2, y: bounds.top + 24 });
      } else setRequest({ x: event.clientX, y: event.clientY });
      if (event.isTrusted) { unlockSounds(); playSound("open"); }
    };
    card.addEventListener("contextmenu", open);
    return () => card.removeEventListener("contextmenu", open);
  }, [disabled]);
  return { surface, request };
}
