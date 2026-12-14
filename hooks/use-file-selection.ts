"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import {
  deleteFiles,
  getFileDownloadUrls,
  moveFilesToFolder,
} from "@/lib/actions/file.actions";
import {
  canMoveFile,
  MAX_BULK_MOVE,
  moveDestinations,
} from "@/lib/folder-view";
import { beginWorkspaceMutation } from "@/lib/cache/browser-workspace";
import { changeWorkspaceFiles } from "@/lib/cache/optimistic-workspace";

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
  useEffect(() => {
    setSelection([]);
  }, [scope]);
  const ids = useMemo(() => new Set(files.map((file) => file.$id)), [files]);
  const selected = selection.filter((id) => ids.has(id));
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
  const clear = () => {
    if (!busy) setSelection([]);
  };
  const move = async (destination: string) => {
    if (busy || !destinations.some((folder) => folder.id === destination))
      return;
    const moving = selectedFiles.filter((file) =>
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

  const download = async () => {
    if (busy || !selectedFiles.length) return;
    setBusy(true);
    const feedback = toast({
      title: "Preparing downloads",
      description: `${selectedFiles.length} ${selectedFiles.length === 1 ? "file" : "files"} selected.`,
      duration: Infinity,
    });
    try {
      const result = await getFileDownloadUrls(selected);
      if ("error" in result) throw new Error(result.error);
      let failed = 0;
      for (const item of result.downloads) {
        if (!("downloadUrl" in item) || !item.downloadUrl) {
          failed++;
          continue;
        }
        const link = document.createElement("a");
        link.href = item.downloadUrl;
        link.download =
          item.name ||
          selectedFiles.find((file) => file.$id === item.id)?.name ||
          "download";
        link.rel = "noopener noreferrer";
        link.target = "_blank";
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
      feedback.update({
        duration: 4500,
        title: failed ? "Some downloads failed" : "Downloads requested",
        description: failed
          ? `${failed} files could not be downloaded. Please try again.`
          : "If prompted, allow your browser to download multiple files.",
        variant: failed ? "destructive" : "default",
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
    clear,
    move,
    remove,
    download,
    copyNames,
  };
}
