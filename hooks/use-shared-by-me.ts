"use client";

import { useCallback, useRef, useState } from "react";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";
import { useWorkspaceQuery } from "./use-workspace-query";
import { readSharedByMe } from "@/lib/cache/workspace-reads";
import { updateFileUsers } from "@/lib/actions/file.actions";
import { revokeProtectedLink } from "@/lib/actions/library.actions";
import { unwrapWorkspace } from "@/lib/cache/workspace-resources";
import { beginWorkspaceMutation, type WorkspacePatch } from "@/lib/cache/browser-workspace";
import { changeWorkspaceFiles } from "@/lib/cache/optimistic-workspace";
import { isSharingDashboard, revokeLinkPatch, type SharingLink, type SharingView } from "@/lib/shared-by-me";
import { useToast } from "./use-toast";

export function useSharedByMe(view: SharingView, cursor: string) {
  const account = useWorkspaceAccount();
  const loader = useCallback(async () => unwrapWorkspace(await readSharedByMe(account, view, cursor)), [account, view, cursor]);
  const query = useWorkspaceQuery(`shared-by-me:${view}:${cursor}`, loader, isSharingDashboard);
  const locks = useRef(new Set<string>());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const { toast } = useToast();
  const run = async (key: string, patch: WorkspacePatch, operation: () => Promise<WorkspacePatch | undefined>, title: string, description?: string) => {
    if (locks.current.has(key)) return;
    const transaction = beginWorkspaceMutation(patch, [key]);
    if (!transaction) return;
    locks.current.add(key); setPending(new Set(locks.current));
    try { transaction.commit(await operation()); toast({ title, description }); }
    catch (cause) {
      transaction.rollback();
      toast({ title: "Could not update sharing", description: `${cause instanceof Error ? cause.message : "Please try again."} Previous settings were restored.`, variant: "destructive" });
    } finally { locks.current.delete(key); setPending(new Set(locks.current)); }
  };
  const removeAccess = (file: CloudenceFile, email: string, viaFolder: boolean) => run(`file:${file.$id}`,
    changeWorkspaceFiles([{ file, changes: { users: file.users.filter(value => value.trim().toLowerCase() !== email) } }]), async () => {
      const result = await updateFileUsers({ fileId: file.$id, removeEmails: [email], path: "/shared-by-me" });
      if ("error" in result) throw new Error(String(result.error));
      if (!("$id" in result)) throw new Error("The updated file was not returned.");
      const saved = result as CloudenceFile;
      return changeWorkspaceFiles([{ file, changes: { users: saved.users, shareExpiresAt: saved.shareExpiresAt, shareExpiresAtByUser: saved.shareExpiresAtByUser } }]);
    }, "Direct file access removed", viaFolder ? "Folder permissions are managed separately from direct file access." : undefined);
  const revokeLink = (link: SharingLink) => run(`protected-link:${link.id}`, revokeLinkPatch(link.id), async () => {
    await revokeProtectedLink(link.fileId, link.id); return undefined;
  }, "Protected link revoked");
  return { ...query, pending, removeAccess, revokeLink };
}
