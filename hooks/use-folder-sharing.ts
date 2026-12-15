"use client";

import { useRef, useState } from "react";
import { updateFolderSharing } from "@/lib/actions/file.actions";
import { beginWorkspaceMutation } from "@/lib/cache/browser-workspace";
import { changeWorkspaceFolder } from "@/lib/cache/optimistic-workspace";
import { useToast } from "./use-toast";

export function useFolderSharing(folder: CloudenceFolder, onClose: () => void) {
  const [emails, setEmails] = useState((folder.sharedWith || []).join(", "));
  const [error, setError] = useState("");
  const lock = useRef(false);
  const { toast } = useToast();
  const save = async (recipients?: string[]) => {
    if (lock.current || folder.pending) return;
    const users = [...new Set((recipients || emails.split(/[,;\n]+/)).map(value => value.trim().toLowerCase()).filter(Boolean))];
    if (users.length > 50 || users.some(value => value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))) {
      setError("Enter up to 50 valid email addresses, separated by commas."); return;
    }
    const transaction = beginWorkspaceMutation(changeWorkspaceFolder(folder.section, folder.id, { ...folder, sharedWith: users }), [`folders:${folder.section}`]);
    if (!transaction) return;
    lock.current = true;
    onClose();
    try {
      const result = await updateFolderSharing(folder.id, users);
      if ("error" in result) throw new Error(result.error);
      transaction.commit(changeWorkspaceFolder(folder.section, folder.id, result.folder));
      toast({ title: users.length ? "Folder sharing updated" : "Folder sharing stopped" });
    } catch (cause) {
      transaction.rollback();
      toast({ title: "Could not update folder sharing", description: `${cause instanceof Error ? cause.message : "Please try again."} Previous permissions were restored.`, variant: "destructive" });
    } finally { lock.current = false; }
  };
  return { emails, setEmails, error, save };
}
