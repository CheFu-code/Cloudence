"use client";

export function WorkspaceQueryStatus({ offline, refreshing, error, hasData, refresh }: {
  offline: boolean; refreshing: boolean; error?: string; hasData: boolean; refresh: () => void;
}) {
  return (
    <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
      <p role="status" aria-live="polite">
        {offline ? hasData ? "You're offline. Showing saved files." : "You're offline. Reconnect to load this view."
          : error || (refreshing ? hasData ? "Updating…" : "Loading files…" : "")}
      </p>
      <button type="button" onClick={refresh} disabled={offline || refreshing}
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
        Refresh
      </button>
    </div>
  );
}
