"use client";
import { useWorkspaceFeatures } from "./WorkspacePlanProvider";

import { useState } from "react";
import {
  getTrash,
  purgeTrash,
  restoreTrash,
  type RetainedFile,
} from "@/lib/actions/library.actions";
import { convertFileSize } from "@/lib/utils";
import { invalidateBrowserWorkspace } from "@/lib/cache/browser-workspace";
import { useToast } from "@/hooks/use-toast";

export default function TrashList({
  initialFiles,
  initialCursor,
}: {
  initialFiles: RetainedFile[];
  initialCursor: string | null;
}) {
  const features = useWorkspaceFeatures();
  const [files, setFiles] = useState(initialFiles);
  const [cursor, setCursor] = useState(initialCursor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const loadMore = async () => {
    if (!cursor || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await getTrash(cursor);
      setFiles((current) => [...current, ...result.files]);
      setCursor(result.nextCursor);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Deleted files could not be loaded.");
      toast({ title: "Could not load deleted files", description: requestError instanceof Error ? requestError.message : "Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const change = async (file: RetainedFile, action: "restore" | "purge") => {
    if (busy) return;
    if (action === "purge" && !window.confirm(`Permanently delete ${file.name}? This cannot be undone.`)) {
      return;
    }
    setBusy(true);
    setError("");
    const position = files.findIndex((item) => item.id === file.id);
    setFiles((current) => current.filter((item) => item.id !== file.id));
    try {
      if (action === "restore") await restoreTrash(file.id);
      else await purgeTrash(file.id);
      invalidateBrowserWorkspace();
      toast({ title: action === "restore" ? "File restored" : "File permanently deleted", description: file.name });
    } catch (requestError) {
      setFiles((current) => { const restored = current.filter((item) => item.id !== file.id); restored.splice(Math.max(0, position), 0, file); return restored; });
      setError(requestError instanceof Error ? requestError.message : "The file could not be updated.");
      toast({ title: action === "restore" ? "Restore failed" : "Delete failed", description: "The file was returned to the list. Please try again.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="w-full space-y-4">
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        Pro retains deleted files for 7 days and Pro Plus for 30 days. Retained
        files use storage. Restoring a file does not restore its sharing access.
      </p>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {files.length ? (
        <ul className="space-y-3">
          {files.map((file) => (
            <li key={file.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">{file.name}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {convertFileSize(file.size)} · Kept until{" "}
                  {file.purgeAfter ? new Date(file.purgeAfter).toLocaleDateString() : "retention ends"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {features.recovery && file.canRestore && (
                  <button type="button" disabled={busy} onClick={() => change(file, "restore")} className="rounded-lg border border-teal-700 px-3 py-2 text-sm font-semibold text-teal-800 disabled:opacity-50">
                    Restore
                  </button>
                )}
                <button type="button" disabled={busy} onClick={() => change(file, "purge")} className="rounded-lg border border-error/30 px-3 py-2 text-sm font-semibold text-error disabled:opacity-50">
                  Delete permanently
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No deleted files available for recovery.
        </p>
      )}
      {cursor && (
        <button type="button" disabled={busy} onClick={loadMore} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">
          {busy ? "Loading…" : "Load more"}
        </button>
      )}
    </section>
  );
}
