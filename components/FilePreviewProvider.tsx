"use client";

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import type { PreviewRequest } from "@/lib/file-preview";

const FilePreviewDialog = dynamic(() => import("./file-preview/FilePreviewDialog"), {
  ssr: false,
  loading: () => <p role="status" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border bg-white px-4 py-2 text-xs text-slate-600 shadow-sm">Opening preview…</p>,
});

const PreviewContext = createContext<((request: PreviewRequest, trigger: HTMLElement) => void) | null>(null);
export const useFilePreview = () => useContext(PreviewContext);

export function FilePreviewProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<PreviewRequest>();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  const activeRequest = useRef<PreviewRequest>();
  const show = useCallback((next: PreviewRequest, element: HTMLElement) => {
    activeRequest.current = next;
    trigger.current = element;
    setRequest(next);
    setOpen(true);
  }, []);
  const restoreFocus = useCallback((event: Event) => {
    event.preventDefault();
    if (trigger.current?.isConnected) trigger.current.focus();
    else document.querySelector<HTMLElement>("#main-content")?.focus();
  }, []);

  return (
    <PreviewContext.Provider value={show}>
      {children}
      {request && <FilePreviewDialog request={request} open={open} onOpenChange={setOpen} restoreFocus={restoreFocus} onActionComplete={() => {
        // A late save from an old preview must not close a newer one.
        if (activeRequest.current === request) setOpen(false);
      }} />}
    </PreviewContext.Provider>
  );
}
