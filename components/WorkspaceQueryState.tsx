"use client";

import { CloudOff, RefreshCw, Check, CloudUpload } from "lucide-react";

type Props = {
  loading: boolean;
  refreshing: boolean;
  offline: boolean;
  error?: string;
  saving?: number;
  refresh: () => Promise<void>;
};

export default function WorkspaceQueryState({
  loading,
  refreshing,
  offline,
  error,
  saving,
  refresh,
}: Props) {
  return (
    <div className="flex min-h-7 w-full items-center justify-between gap-3 text-[11px] text-slate-500">
      <span
        className="flex min-w-0 items-center gap-1.5"
        role="status"
        aria-live="polite"
      >
        {offline ? (
          <>
            <CloudOff className="size-3.5 shrink-0" />
            You’re offline. Showing saved files.
          </>
        ) : saving ? (
          <>
            <CloudUpload className="size-3.5 shrink-0 text-teal-600" />
            Saving {saving > 1 ? `${saving} changes` : "changes"}…
          </>
        ) : error ? (
          <span className="text-red">{error}</span>
        ) : refreshing ? (
          <>
            <RefreshCw className="workspace-spinner size-3 shrink-0" />
            {loading ? "Loading your files…" : "Updating…"}
          </>
        ) : (
          <>
            <Check className="size-3 shrink-0 text-teal-600" />
            Up to date
          </>
        )}
      </span>
      <button
        type="button"
        disabled={refreshing || offline || Boolean(saving)}
        onClick={() => {
          refresh().catch(() => undefined);
        }}
        className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 hover:bg-white hover:text-teal-700 disabled:opacity-40"
      >
        <RefreshCw className="size-3" />
        Refresh
      </button>
    </div>
  );
}

export { WorkspaceSkeleton } from "./WorkspaceSkeleton";
