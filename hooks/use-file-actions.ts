"use client";
import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { beginWorkspaceMutation } from "@/lib/cache/browser-workspace";
import { changeWorkspaceFiles } from "@/lib/cache/optimistic-workspace";
import { canMoveFile, NO_MOVE_DESTINATION } from "@/lib/folder-view";
import {
  deleteFile,
  getFileDownloadUrl,
  renameFile,
  updateFileUsers,
  moveFileToFolder,
} from "@/lib/actions/file.actions";
import {
  invalidEmails,
  localDateTime,
  normalizeEmails,
  renameFilename,
  addRecipients,
  removeRecipient,
} from "@/lib/file-input";

export function useFileActions(file: CloudenceFile, initialOpen = false, onActionComplete?: () => void) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(initialOpen);
  const [action, setAction] = useState<ActionType | null>(null);
  const [name, setName] = useState(file.name);
  const [isLoading, setIsLoading] = useState(false);
  const [emails, setEmails] = useState<string[]>([]);
  const [expiry, setExpiry] = useState(localDateTime(file.shareExpiresAt));
  const [folderId, setFolderId] = useState(NO_MOVE_DESTINATION);
  const canMove = canMoveFile(file, folderId);
  const invalid = invalidEmails(emails);
  const emailError = invalid.length
    ? `Check these email addresses: ${invalid.join(", ")}`
    : "";
  const expiryError =
    expiry &&
    (!Number.isFinite(Date.parse(expiry)) || Date.parse(expiry) <= Date.now())
      ? "Choose a future date and time, or clear it for no expiration."
      : "";
  const hasShareChanges =
    normalizeEmails(emails).length > 0 ||
    expiry !== localDateTime(file.shareExpiresAt);
  const canShare = !emailError && !expiryError && hasShareChanges;
  const { toast } = useToast();

  const path = usePathname();

  const closeAllModals = () => {
    setIsModalOpen(false);
    setIsDropdownOpen(false);
    setAction(null);
    setName(file.name);
    setEmails([]);
    setExpiry(localDateTime(file.shareExpiresAt));
    setFolderId(NO_MOVE_DESTINATION);
  };

  const handleAction = async () => {
    if (
      !action ||
      isLoading ||
      file.pending ||
      (!file.isOwner && action.value !== "move") ||
      (action.value === "share" && !canShare) ||
      (action.value === "rename" && !name.trim()) ||
      (action.value === "move" && !canMove)
    )
      return;
    const actions = {
      rename: () =>
        renameFile({ fileId: file.$id, name, extension: file.extension, path }),
      share: () =>
        updateFileUsers({
          fileId: file.$id,
          addEmails: normalizeEmails(emails).length
            ? normalizeEmails(emails)
            : undefined,
          path,
          shareExpiresAt:
            expiry === localDateTime(file.shareExpiresAt)
              ? undefined
              : expiry
                ? new Date(expiry).toISOString()
                : "",
        }),
      delete: () => deleteFile({ fileId: file.$id, path }),
      move: () =>
        moveFileToFolder({
          fileId: file.$id,
          folderId: folderId || null,
          path,
        }),
    };

    if (!(action.value in actions)) return;
    const changes =
      action.value === "rename"
        ? { name: renameFilename(name, file.extension) }
        : action.value === "move"
          ? { folderId: folderId || null }
          : action.value === "share"
            ? {
                users: addRecipients(file.users, emails),
                shareExpiresAt: expiry
                  ? new Date(expiry).toISOString()
                  : undefined,
              }
            : undefined;
    const transaction = beginWorkspaceMutation(
      changeWorkspaceFiles([
        { file, changes, remove: action.value === "delete" },
      ]),
      [`file:${file.$id}`],
    );
    if (!transaction) return;
    setIsLoading(true);
    closeAllModals();
    if (
      (action.value === "delete" || action.value === "move") &&
      typeof window !== "undefined"
    ) {
      window.requestAnimationFrame?.(() => {
        if (window.location.pathname === path)
          document
            .querySelector<HTMLElement>("[data-files-heading]")
            ?.focus({ preventScroll: true });
      });
    }

    try {
      const result = await actions[action.value as keyof typeof actions]();
      if (!result || ("error" in result && result.error))
        throw new Error(
          result && "error" in result
            ? String(result.error)
            : "The change could not be saved.",
        );
      if (result) {
        const saved = "$id" in result ? (result as CloudenceFile) : undefined;
        transaction.commit(
          saved
            ? changeWorkspaceFiles([
                {
                  file,
                  changes:
                    action.value === "rename"
                      ? { name: saved.name }
                      : {
                          users: saved.users,
                          shareExpiresAt: saved.shareExpiresAt,
                          shareExpiresAtByUser: saved.shareExpiresAtByUser,
                        },
                },
              ])
            : undefined,
        );
        toast({
          title: {
            rename: "File renamed",
            share: "Sharing updated",
            delete: "File deleted",
            move: "File moved",
          }[action.value as keyof typeof actions],
          description:
            action.value === "delete"
              ? `${file.name} was removed.`
              : "Your change is saved.",
        });
        onActionComplete?.();
      }
    } catch (error) {
      transaction.rollback();
      toast({
        title: `${action.label} failed`,
        description: `${error instanceof Error ? error.message : "Please try again."} The previous state was restored.`,
        className: "error-toast",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveUser = async (email: string) => {
    if (isLoading || file.pending || !file.isOwner) return;
    const transaction = beginWorkspaceMutation(
      changeWorkspaceFiles([
        { file, changes: { users: removeRecipient(file.users, email) } },
      ]),
      [`file:${file.$id}`],
    );
    if (!transaction) return;
    setIsLoading(true);

    try {
      const result = await updateFileUsers({
        fileId: file.$id,
        removeEmails: [email],
        path,
      });

      if (result && "error" in result && result.error) {
        throw new Error(String(result.error));
      }

      const saved =
        result && "$id" in result ? (result as CloudenceFile) : undefined;
      transaction.commit(
        saved
          ? changeWorkspaceFiles([
              {
                file,
                changes: {
                  users: saved.users,
                  shareExpiresAt: saved.shareExpiresAt,
                  shareExpiresAtByUser: saved.shareExpiresAtByUser,
                },
              },
            ])
          : undefined,
      );
      toast({
        title: "Share settings updated",
        description: `${email} was removed.`,
      });
      closeAllModals();
      onActionComplete?.();
    } catch (error) {
      transaction.rollback();
      toast({
        title: "Share update failed",
        description:
          error instanceof Error ? error.message : "Please try again.",
        className: "error-toast",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isLoading || file.pending) return;
    setIsLoading(true);
    setIsDropdownOpen(false);

    try {
      const res = await getFileDownloadUrl(file.$id);
      if (res && "error" in res && res.error) {
        toast({
          title: "Download failed",
          description: String(res.error),
          className: "error-toast",
        });
        return;
      }
      if (res && "downloadUrl" in res && res.downloadUrl) {
        const a = document.createElement("a");
        a.href = res.downloadUrl;
        a.download = file.name;
        a.target = "_blank";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast({
          title: "Download started",
          description: `Downloading ${file.name}...`,
        });
      } else throw new Error("A download link could not be created. Please try again.");
    } catch (error) {
      toast({
        title: "Download failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not download file. Please try again.",
        className: "error-toast",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return {
    isModalOpen,
    setIsModalOpen,
    isDropdownOpen,
    setIsDropdownOpen,
    action,
    setAction,
    name,
    setName,
    isLoading,
    emails,
    setEmails,
    expiry,
    setExpiry,
    emailError,
    expiryError,
    canShare,
    folderId,
    canMove,
    setFolderId,
    closeAllModals,
    handleAction,
    handleRemoveUser,
    handleDownload,
  };
}
