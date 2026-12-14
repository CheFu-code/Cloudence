"use client";
import { useMemo } from "react";

import { useFileView } from "@/hooks/use-file-view";
import Sort from "@/components/Sort";
import Card from "@/components/SelectableFileCard";
import { ViewToggle } from "@/components/ViewToggle";
import { cn, convertFileSize } from "@/lib/utils";
import FolderBrowser from "@/components/FolderBrowser";
import { useFileSelection } from "@/hooks/use-file-selection";
import { MAX_BULK_MOVE } from "@/lib/folder-view";
import { Button } from "@/components/ui/button";
import { FolderInput, X } from "lucide-react";

interface TypeFileViewProps {
  type: string;
  files: CloudenceFile[];
  initialSort?: string;
  folders?: CloudenceFolder[];
  folderId?: string;
  nextOffset?: number;
  offset?: number;
}

export default function TypeFileView({
  type,
  files,
  initialSort = "$createdAt-desc",
  folders = [],
  folderId,
  nextOffset,
  offset = 0,
}: TypeFileViewProps) {
  const {
    currentSort,
    currentView,
    setCurrentView,
    handleSortChange,
    sortedFiles,
  } = useFileView(files, initialSort);
  const visibleFiles = useMemo(
    () =>
      sortedFiles.filter((file) =>
        folderId ? file.folderId === folderId : !file.folderId,
      ),
    [sortedFiles, folderId],
  );
  const selection = useFileSelection(
    visibleFiles,
    `${folderId || "root"}:${offset}`,
  );

  return (
    <>
      <section
        className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-3"
        aria-label="File controls"
      >
        <div className="w-full min-w-0 sm:w-auto">
          <div className="flex items-baseline justify-between gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </h1>
            <p className="shrink-0 text-xs text-slate-500 sm:hidden">
              {convertFileSize(
                visibleFiles.reduce((size, file) => size + file.size, 0),
              )}{" "}
              shown
            </p>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {visibleFiles.length} {visibleFiles.length === 1 ? "file" : "files"}
            <span
              aria-hidden="true"
              className="mx-2 hidden sm:inline"
            >
              ·
            </span>
            <span className="hidden sm:inline">
              {convertFileSize(
                visibleFiles.reduce((size, file) => size + file.size, 0),
              )}{" "}
              shown
            </span>
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <div className="min-w-0 flex-1">
            <Sort value={currentSort} onSortChange={handleSortChange} />
          </div>
          <ViewToggle view={currentView} onChange={setCurrentView} />
        </div>
      </section>

      <FolderBrowser
        section={type}
        folders={folders}
        folderId={folderId}
        offset={offset}
        nextOffset={nextOffset}
      />

      <section className="w-full" aria-label="Files">
        <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
          <h2
            tabIndex={-1}
            data-files-heading
            className="text-sm font-semibold text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            {folderId ? "Folder files" : "All files"}
          </h2>
          {visibleFiles.length > 0 && (
            <button
              type="button"
              onClick={
                selection.selected.length
                  ? selection.clear
                  : selection.selectPage
              }
              disabled={selection.busy}
              className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-white hover:text-teal-700"
            >
              {selection.selected.length ? "Clear selection" : "Select files"}
            </button>
          )}
        </div>
        {selection.selected.length > 0 && (
          <div
            className="selection-toolbar mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-2"
            role="region"
            aria-label="Selected files"
          >
            <span
              className="mr-auto pl-2 text-xs font-medium text-teal-900"
              role="status"
            >
              {selection.selected.length} selected
            </span>
            <select
              aria-label="Move selected files to"
              value={selection.destination}
              onChange={(event) => selection.setDestination(event.target.value)}
              disabled={selection.busy}
              className="h-9 min-w-0 max-w-[180px] rounded-lg border border-teal-200 bg-white px-2 text-xs"
            >
              <option value="">Outside folders</option>
              {folders
                .filter((folder) => !folder.pending)
                .map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
            </select>
            <Button
              size="sm"
              className="h-9 bg-teal-700 text-white hover:bg-teal-800"
              disabled={
                selection.busy || selection.destination === (folderId || "")
              }
              onClick={selection.move}
            >
              <FolderInput />
              {selection.busy ? "Moving…" : "Move"}
            </Button>
            <button
              type="button"
              aria-label="Clear selection"
              onClick={selection.clear}
              disabled={selection.busy}
              className="flex size-9 items-center justify-center rounded-lg text-teal-800 hover:bg-teal-100"
            >
              <X className="size-4" />
            </button>
          </div>
        )}
        {visibleFiles.length ? (
          <div
            data-view={currentView}
            className={cn(
              "workspace-files w-full",
              currentView === "grid"
                ? "grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
                : "flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-1",
            )}
          >
            {visibleFiles.map((file) => (
              <Card
                key={file.$id}
                file={file}
                folders={folders}
                selected={selection.selected.includes(file.$id)}
                selectionDisabled={
                  selection.busy ||
                  (!selection.selected.includes(file.$id) &&
                    selection.selected.length >= MAX_BULK_MOVE)
                }
                onSelect={selection.toggle}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-4 py-10 text-center">
            <FolderInput
              className="mx-auto mb-3 size-7 text-teal-600/60"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-slate-700">
              {folderId
                ? "A little room to organize"
                : "Space for your next idea"}
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {folderId
                ? "Move files here or upload something new."
                : "Upload files, or open a folder to see what’s inside."}
            </p>
          </div>
        )}
      </section>
    </>
  );
}
