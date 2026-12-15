"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import {
  deleteFiles,
  createFolderAndMoveFiles,
  getFileDownloadUrls,
  moveFilesToFolder,
} from "@/lib/actions/file.actions";
import {
  canMoveFile,
  MAX_BULK_MOVE,
  moveDestinations,
} from "@/lib/folder-view";
import { beginWorkspaceMutation } from "@/lib/cache/browser-workspace";
import {
  changeWorkspaceFiles,
  changeWorkspaceFolder,
} from "@/lib/cache/optimistic-workspace";
import type { WorkspacePatch } from "@/lib/cache/browser-workspace";
import { useZipDownload } from "./use-zip-download";

function focusFiles() {
  if (typeof window !== "undefined")
    window.requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>("[data-files-heading]")
        ?.focus({ preventScroll: true });
    });
}

export function useFileSelection(
  files: CloudenceFile[],
  scope: string,
  folders: CloudenceFolder[] = [],
) {
  const [selection, setSelection] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const path = usePathname();
  const { toast } = useToast();
  const zip = useZipDownload();
  useEffect(() => {
    setSelection([]);
  }, [scope]);
  const ids = useMemo(() => new Set(files.map((file) => file.$id)), [files]);
  const selected = useMemo(() => selection.filter((id) => ids.has(id)), [selection, ids]);
  const selectedFiles = files.filter((file) => selected.includes(file.$id));
  const destinations = moveDestinations(folders, selectedFiles);
  const canDelete =
    selectedFiles.length > 0 &&
    selectedFiles.every((file) => file.isOwner && !file.pending);
  const toggle = useCallback(
    (id: string) => {
      if (busy) return;
      setSelection((previous) =>
        previous.includes(id)
          ? previous.filter((value) => value !== id)
          : previous.filter((value) => ids.has(value)).length < MAX_BULK_MOVE
            ? [...previous.filter((value) => ids.has(value)), id]
            : previous,
      );
    },
    [busy, ids],
  );
  const selectPage = () => {
    if (!busy)
      setSelection(
        files
          .filter((file) => !file.pending)
          .slice(0, MAX_BULK_MOVE)
          .map((file) => file.$id),
      );
  };
  const selectOnly = useCallback((id: string) => { if (!busy && ids.has(id)) setSelection([id]); }, [busy, ids]);
  const clear = () => {
    if (!busy) setSelection([]);
  };
  const createAndMove = async (name: string) => {
    const trimmed = name.trim();
    if (
      busy ||
      !selectedFiles.length ||
      selectedFiles.some((file) => file.pending) ||
      !trimmed ||
      trimmed.length > 80
    )
      return;
    const section = path.split("/")[1] as CloudenceFolder["section"];
    const draft: CloudenceFolder = {
      id: `pending-${crypto.randomUUID()}`,
      name: trimmed,
      section,
      createdAt: new Date().toISOString(),
    };
    const patchFor = (folder: CloudenceFolder): WorkspacePatch => {
      const folderPatch = changeWorkspaceFolder(section, draft.id, folder);
      const filePatch = changeWorkspaceFiles(
        selectedFiles.map((file) => ({
          file,
          changes: { folderId: folder.id },
        })),
      );
      return (key, data, pending) =>
        filePatch(key, folderPatch(key, data, pending), pending);
    };
    const transaction = beginWorkspaceMutation(patchFor(draft), [
      `folders:${section}`,
      ...selected.map((id) => `file:${id}`),
    ]);
    if (!transaction) return;
    setBusy(true);
    focusFiles();
    try {
      const result = await createFolderAndMoveFiles({
        section,
        name: trimmed,
        fileIds: selected,
        path,
      });
      if ("error" in result) {
        // Creation can succeed while the move fails. Keep the real empty folder
        // and restore the files; never delete a folder another tab could use.
        if (result.folder)
          transaction.commit(
            changeWorkspaceFolder(section, draft.id, result.folder),
          );
        else transaction.rollback();
        toast({
          title: result.folder
            ? "Folder created, move failed"
            : "Create and move failed",
          description: `${result.error} Your files stayed in their previous locations.`,
          variant: "destructive",
        });
        return;
      }
      transaction.commit(patchFor(result.folder));
      setSelection([]);
      toast({
        title: `${result.moved} ${result.moved === 1 ? "file" : "files"} moved`,
        description: `Moved to ${result.folder.name}.`,
      });
    } catch (error) {
      transaction.rollback();
      toast({
        title: "Create and move failed",
        description: `${error instanceof Error ? error.message : "Please try again."} Your files were restored.`,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };
  const move = async (destination: string, fileIds = selected) => {
    const candidates = files.filter((file) => fileIds.includes(file.$id));
    if (busy || !moveDestinations(folders, candidates).some((folder) => folder.id === destination))
      return;
    const moving = candidates.filter((file) =>
      canMoveFile(file, destination),
    );
    if (!moving.length) return;
    const transaction = beginWorkspaceMutation(
      changeWorkspaceFiles(
        moving.map((file) => ({
          file,
          changes: { folderId: destination || null },
        })),
      ),
      moving.map((file) => `file:${file.$id}`),
    );
    if (!transaction) return;
    focusFiles();
    setBusy(true);
    try {
      const result = await moveFilesToFolder({
        fileIds: moving.map((file) => file.$id),
        folderId: destination || null,
        path,
      });
      if ("error" in result) throw new Error(result.error);
      transaction.commit();
      setSelection([]);
      toast({
        title: `${result.moved} ${result.moved === 1 ? "file" : "files"} moved`,
      });
    } catch (error) {
      transaction.rollback();
      toast({
        title: "Move failed",
        description: `${error instanceof Error ? error.message : "Please try again."} Files were returned to their previous locations.`,
        className: "error-toast",
      });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy || !canDelete) return;
    const transaction = beginWorkspaceMutation(
      changeWorkspaceFiles(
        selectedFiles.map((file) => ({ file, remove: true })),
      ),
      selected.map((id) => `file:${id}`),
    );
    if (!transaction) return;
    setBusy(true);
    focusFiles();
    try {
      const result = await deleteFiles({ fileIds: selected, path });
      if ("error" in result) throw new Error(result.error);
      const deleted = new Set(result.deletedIds);
      transaction.commit(
        changeWorkspaceFiles(
          selectedFiles
            .filter((file) => deleted.has(file.$id))
            .map((file) => ({ file, remove: true })),
        ),
      );
      setSelection(selected.filter((id) => !deleted.has(id)));
      if (result.failed.length) {
        toast({
          title: deleted.size
            ? `${deleted.size} deleted, ${result.failed.length} failed`
            : "Delete failed",
          description: `${result.failed[0].error} Files that could not be deleted were restored.`,
          variant: "destructive",
        });
      } else {
        toast({
          title: `${deleted.size} ${deleted.size === 1 ? "file" : "files"} deleted`,
        });
      }
    } catch (error) {
      transaction.rollback();
      toast({
        title: "Delete failed",
        description: `${error instanceof Error ? error.message : "Please try again."} Your files were restored.`,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const download = async (asZip = false) => {
    if (busy || !selectedFiles.length) return;
    setBusy(true);
    // Browsers can block all but the first automatic download from one gesture.
    // Use one streamed archive for a multi-file selection, without buffering it
    // into a browser Blob or requiring multiple-download permissions.
    if (asZip || selectedFiles.length > 1) {
      try { await zip.download({ fileIds: selectedFiles.map(file => file.$id) }); }
      finally { setBusy(false); }
      return;
    }
    const feedback = toast({
      title: "Preparing download",
      description: selectedFiles[0].name,
      duration: Infinity,
    });
    try {
      const result = await getFileDownloadUrls(selected);
      if ("error" in result) throw new Error(result.error);
      const item = result.downloads.find(item => item.id === selectedFiles[0].$id);
      if (!item || !("downloadUrl" in item) || !item.downloadUrl)
        throw new Error(item && "error" in item ? String(item.error) : "The file could not be downloaded. Please try again.");
      const link = document.createElement("a");
      link.href = item.downloadUrl;
      link.download = item.name || selectedFiles[0].name;
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
      feedback.update({
        duration: 4500,
        title: "Download requested",
        description: "Follow progress in your browser's downloads.",
      });
    } catch (error) {
      feedback.update({
        duration: 4500,
        title: "Download failed",
        description:
          error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const copyNames = async () => {
    if (busy || !selectedFiles.length) return;
    try {
      await navigator.clipboard.writeText(
        selectedFiles.map((file) => file.name).join("\n"),
      );
      toast({ title: "File names copied" });
    } catch {
      toast({
        title: "Could not copy file names",
        description: "Allow clipboard access and try again.",
        variant: "destructive",
      });
    }
  };
  return {
    selected,
    destinations,
    canDelete,
    busy,
    toggle,
    selectPage,
    selectOnly,
    clear,
    move,
    createAndMove,
    remove,
    download,
    downloadAsZip: () => download(true),
    copyNames,
  };
}
