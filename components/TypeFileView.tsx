"use client";
import { useCallback, useMemo, useRef } from "react";
import {
  spring,
  transition as motionTransition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion";

import { useFileView } from "@/hooks/use-file-view";
import Sort from "@/components/Sort";
import Card from "@/components/SelectableFileCard";
import PresenceSurface, {
  focusAdjacentPresenceItem,
  PresenceGroup,
} from "@/components/PresenceSurface";
import { ViewToggle } from "@/components/ViewToggle";
import { cn, convertFileSize } from "@/lib/utils";
import FolderBrowser from "@/components/FolderBrowser";
import { useFileSelection } from "@/hooks/use-file-selection";
import { MAX_BULK_MOVE } from "@/lib/folder-view";
import FileSelectionToolbar from "@/components/FileSelectionToolbar";
import { CloudUpload, FolderInput } from "lucide-react";
import WorkspaceUploadLink from "@/components/WorkspaceUploadLink";
import { useFileDragDrop } from "@/hooks/use-file-drag-drop";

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
    `${type}:${folderId || "root"}:${offset}`,
    folders,
  );
  const fileDrop = useFileDragDrop({
    section: type,
    files: visibleFiles,
    selected: selection.selected,
    busy: selection.busy,
    onMove: selection.move,
    onSelect: selection.selectOnly,
  });
  const filesHeading = useRef<HTMLHeadingElement>(null);
  const reflow = useTempoTransition(spring.reflow);
  const fade = useTempoTransition(motionTransition.fade);
  const focusLeavingItem = useCallback(
    (element: HTMLDivElement) =>
      focusAdjacentPresenceItem(element, filesHeading.current),
    [],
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
            <span aria-hidden="true" className="mx-2 hidden sm:inline">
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
        fileDrop={fileDrop}
        section={type}
        folders={folders}
        folderId={folderId}
        offset={offset}
        nextOffset={nextOffset}
      />

      <section className="w-full" aria-label="Files">
        <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
          <h2
            ref={filesHeading}
            tabIndex={-1}
            data-files-heading
            className="text-sm font-semibold text-slate-800 outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            {folderId ? "Folder files" : "All files"}
          </h2>
          <PresenceGroup mode="wait" initial={false}>
            {selection.selected.length > 0 ? (
              <PresenceSurface
                key="selection-toolbar"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: fade }}
                transition={fade}
                onExitStart={focusLeavingItem}
                className="shrink-0"
              >
                <FileSelectionToolbar selection={selection} />
              </PresenceSurface>
            ) : visibleFiles.length > 0 ? (
              <PresenceSurface
                key="select-all"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: fade }}
                transition={fade}
                onExitStart={focusLeavingItem}
                className="shrink-0"
              >
                <button
                  type="button"
                  onClick={selection.selectPage}
                  disabled={selection.busy}
                  className="rounded-md px-2 py-1 text-xs text-slate-500 hover:bg-white hover:text-teal-700"
                >
                  Select all files
                </button>
              </PresenceSurface>
            ) : null}
          </PresenceGroup>
        </div>
        <div
          data-view={currentView}
          className={cn(
            "workspace-files w-full",
            currentView === "grid"
              ? "grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5"
              : cn(
                  "flex flex-col gap-1",
                  visibleFiles.length > 0 &&
                    "rounded-xl border border-slate-200 bg-white p-1",
                ),
          )}
        >
          <PresenceGroup mode="popLayout" initial={false}>
            {visibleFiles.map((file) => (
              <PresenceSurface
                key={file.$id}
                layout="position"
                transition={reflow}
                exit={{ opacity: 0, scale: 0.96, transition: fade }}
                onExitStart={focusLeavingItem}
              >
                <Card
                  file={file}
                  folders={folders}
                  selected={selection.selected.includes(file.$id)}
                  hideActions={
                    selection.selected.length > 1 || selection.busy
                  }
                  dragDisabled={selection.busy}
                  onDragStart={fileDrop.onDragStart}
                  onDragEnd={fileDrop.onDragEnd}
                  selectionDisabled={
                    selection.busy ||
                    (!selection.selected.includes(file.$id) &&
                      selection.selected.length >= MAX_BULK_MOVE)
                  }
                  onSelect={selection.toggle}
                />
              </PresenceSurface>
            ))}
          </PresenceGroup>
        </div>
        {!visibleFiles.length && (
          <div
            className="rounded-xl border-2 border-dashed border-teal-200 bg-white/70 px-4 py-10 text-center"
            role="region"
            aria-label="File upload drop area"
            data-folder-drop-id={folderId || ""}
            data-folder-drop-name={
              folders.find((folder) => folder.id === folderId)?.name || type
            }
            data-folder-drop-section={type}
          >
            {folderId ? (
              <FolderInput
                className="mx-auto mb-3 size-8 text-teal-600"
                aria-hidden="true"
              />
            ) : (
              <CloudUpload
                className="mx-auto mb-3 size-8 text-teal-600"
                aria-hidden="true"
              />
            )}
            <p className="text-sm font-medium text-slate-700">
              Drag and drop files here
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {folderId ? (
                <>
                  Or{" "}
                  <WorkspaceUploadLink>
                    upload something new
                  </WorkspaceUploadLink>
                  .
                </>
              ) : (
                <>
                  Or{" "}
                  <WorkspaceUploadLink>
                    choose files to upload
                  </WorkspaceUploadLink>
                  .
                </>
              )}
            </p>
          </div>
        )}
      </section>
    </>
  );
}
