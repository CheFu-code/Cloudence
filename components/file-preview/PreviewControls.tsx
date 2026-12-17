import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Minus, Plus, RotateCw, Scan } from "lucide-react";

export const previewButton = "inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:pointer-events-none disabled:opacity-35";

export function PreviewButton({ label, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }) {
  return <button type="button" {...props} aria-label={label} title={label} className={previewButton}>{children}</button>;
}

export function ZoomControls({ zoom, onZoom, onRotate }: { zoom: number; onZoom: (zoom: number) => void; onRotate?: () => void }) {
  return (
    <div className="flex items-center gap-0.5" role="group" aria-label="Preview controls">
      <PreviewButton label="Zoom out" disabled={zoom <= 0.5} onClick={() => onZoom(zoom - 0.25)}><Minus className="size-4" /></PreviewButton>
      <span className="w-10 text-center text-[11px] tabular-nums text-slate-600" aria-live="polite">{Math.round(zoom * 100)}%</span>
      <PreviewButton label="Zoom in" disabled={zoom >= 3} onClick={() => onZoom(zoom + 0.25)}><Plus className="size-4" /></PreviewButton>
      <span className="mx-1 h-4 w-px bg-slate-200" />
      <PreviewButton label="Fit to screen" onClick={() => onZoom(1)}><Scan className="size-4" /></PreviewButton>
      {onRotate && <PreviewButton label="Rotate clockwise" onClick={onRotate}><RotateCw className="size-4" /></PreviewButton>}
    </div>
  );
}

export function PreviewStatus({ children, error = false, retry }: { children: ReactNode; error?: boolean; retry?: () => void }) {
  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 px-5 text-center text-sm text-slate-300" role={error ? "alert" : "status"}>
      <p className="max-w-sm leading-6">{children}</p>
      {retry && <button type="button" onClick={retry} className="rounded-lg border border-slate-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 focus-visible:outline focus-visible:outline-teal-400">Try again</button>}
    </div>
  );
}
