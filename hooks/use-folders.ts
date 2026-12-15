"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  saveFolder,
  cleanupFolderPlacements,
} from "@/lib/actions/file.actions";
import { folderHref } from "@/lib/folder-view";
import { useToast } from "@/hooks/use-toast";
import {
  beginWorkspaceMutation,
  invalidateBrowserWorkspace,
} from "@/lib/cache/browser-workspace";
import { changeWorkspaceFolder } from "@/lib/cache/optimistic-workspace";
import { folderMetadataPrefixes } from "@/lib/cache/workspace-invalidation";

export function useFolders(section: string, currentFolderId?: string) {
  const [editing, setEditing] = useState<{
    folder?: CloudenceFolder;
    remove?: boolean;
  } | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [coloring, setColoring] = useState<CloudenceFolder | null>(null);
  const colorLock = useRef(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const query = useSearchParams();
  const [cleanupRemaining, setCleanupRemaining] = useState<number | null>(null);
  const { toast } = useToast();

  const begin = (folder?: CloudenceFolder, remove = false) => {
    setEditing({ folder, remove });
    setName(folder?.name || "");
    setError("");
  };
  const cancel = () => {
    if (!busy) {
      setEditing(null);
      setError("");
    }
  };
  const submit = async () => {
    if (!editing || busy || (!editing.remove && !name.trim())) return;
    const draft: CloudenceFolder = {
      ...editing.folder,
      id: editing.folder?.id || `pending-${crypto.randomUUID()}`,
      name: name.trim(),
      section: section as CloudenceFolder["section"],
      createdAt: editing.folder?.createdAt || new Date().toISOString(),
    };
    const patch = changeWorkspaceFolder(
      section,
      draft.id,
      editing.remove ? undefined : draft,
    );
    const transaction = beginWorkspaceMutation(patch, [`folders:${section}`]);
    if (!transaction) return;
    setBusy(true);
    setError("");
    setEditing(null);
    if (typeof window !== "undefined")
      window.requestAnimationFrame?.(() => {
        if (window.location.pathname === `/${section}`)
          document
            .querySelector<HTMLElement>("[data-files-heading]")
            ?.focus({ preventScroll: true });
      });
    const leavingDeletedFolder = Boolean(
      editing.remove && editing.folder?.id === currentFolderId,
    );
    const rootHref = folderHref(section, query.toString());
    if (leavingDeletedFolder) router.replace(rootHref);
    try {
      const result = await saveFolder({
        section,
        name: name.trim(),
        id: editing.folder?.id,
        remove: editing.remove,
        refresh: !leavingDeletedFolder,
      });
      if ("error" in result) throw new Error(result.error);
      const confirmed = result.folders?.find((folder) =>
        editing.folder
          ? folder.id === editing.folder.id
          : folder.section === section && folder.name === draft.name,
      );
      transaction.commit(
        editing.remove
          ? undefined
          : changeWorkspaceFolder(
              section,
              draft.id,
              confirmed || (editing.folder ? draft : undefined),
            ),
        !editing.remove && confirmed
          ? { revalidate: false, prefixes: folderMetadataPrefixes(section) }
          : undefined,
      );
      toast({
        title: editing.remove
          ? "Folder deleted"
          : editing.folder
            ? "Folder renamed"
            : "Folder created",
      });
    } catch (cause) {
      transaction.rollback();
      if (
        leavingDeletedFolder &&
        typeof window !== "undefined" &&
        `${window.location.pathname}${window.location.search}` === rootHref
      )
        router.replace(folderHref(section, query.toString(), currentFolderId));
      const message =
        cause instanceof Error ? cause.message : "Please try again.";
      setError(message);
      toast({
        title: "Folder update failed",
        description: `${message} The previous state was restored.`,
        className: "error-toast",
      });
    } finally {
      setBusy(false);
    }
  };
  const setColor = async (folder: CloudenceFolder, color: string | null) => {
    if (busy || colorLock.current || folder.pending) return;
    setColoring(null);
    if ((folder.color || null) === color) return;
    const draft = { ...folder };
    if (color === null) delete draft.color;
    else draft.color = color;
    const transaction = beginWorkspaceMutation(changeWorkspaceFolder(section, folder.id, draft), [`folders:${section}`]);
    if (!transaction) return;
    colorLock.current = true;
    setBusy(true);
    try {
      const result = await saveFolder({ section, id: folder.id, color });
      if ("error" in result) throw new Error(result.error);
      const confirmed = result.folders?.find(item => item.id === folder.id);
      if (!confirmed || (confirmed.color || null) !== color) throw new Error("The folder color could not be saved.");
      transaction.commit(changeWorkspaceFolder(section, folder.id, confirmed), {
        revalidate: false,
        prefixes: folderMetadataPrefixes(section),
      });
      toast({ title: color ? "Folder color updated" : "Folder color reset" });
    } catch (cause) {
      transaction.rollback();
      toast({ title: "Could not change folder color", description: `${cause instanceof Error ? cause.message : "Please try again."} The previous color was restored.`, variant: "destructive" });
    } finally {
      colorLock.current = false;
      setBusy(false);
    }
  };
  const cleanup = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await cleanupFolderPlacements(`/${section}`);
      if ("error" in result) throw new Error(result.error);
      invalidateBrowserWorkspace();
      setCleanupRemaining(result.remaining);
      toast({
        title: "Folder cleanup complete",
        description: `${result.cleaned} obsolete placements removed. ${result.remaining ? `${result.remaining} remaining to check; click cleanup again to continue.` : "This pass is finished."}`,
      });
    } catch (cause) {
      toast({
        title: "Cleanup failed",
        description:
          cause instanceof Error ? cause.message : "Please try again.",
        className: "error-toast",
      });
    } finally {
      setBusy(false);
    }
  };
  return {
    editing,
    name,
    setName,
    busy,
    error,
    begin,
    cancel,
    submit,
    cleanup,
    cleanupRemaining,
    coloring,
    setColoring,
    setColor,
  };
}
