"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { moveFilesToFolder } from "@/lib/actions/file.actions";
import { MAX_BULK_MOVE } from "@/lib/folder-view";
import { beginWorkspaceMutation } from "@/lib/cache/browser-workspace";
import { changeWorkspaceFiles } from "@/lib/cache/optimistic-workspace";

export function useFileSelection(files: CloudenceFile[], scope: string) {
  const [selection, setSelection] = useState<string[]>([]);
  const [destination, setDestination] = useState("");
  const [busy, setBusy] = useState(false);
  const path = usePathname();
  const { toast } = useToast();
  useEffect(() => {
    setSelection([]);
  }, [scope]);
  const ids = useMemo(() => new Set(files.map((file) => file.$id)), [files]);
  const selected = selection.filter((id) => ids.has(id));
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
  const move = async () => {
    if (!selected.length || busy) return;
    const transaction = beginWorkspaceMutation(
      changeWorkspaceFiles(
        files
          .filter((file) => selected.includes(file.$id))
          .map((file) => ({
            file,
            changes: { folderId: destination || null },
          })),
      ),
      selected.map((id) => `file:${id}`),
    );
    if (!transaction) return;
    if (typeof document !== "undefined")
      document
        .querySelector<HTMLElement>("[data-files-heading]")
        ?.focus({ preventScroll: true });
    setBusy(true);
    try {
      const result = await moveFilesToFolder({
        fileIds: selected,
        folderId: destination || null,
        path,
      });
      if ("error" in result) throw new Error(result.error);
      transaction.commit();
      setSelection([]);
      toast({ title: `${result.moved} files moved` });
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
  return {
    selected,
    destination,
    setDestination,
    busy,
    toggle,
    selectPage,
    clear,
    move,
  };
}
