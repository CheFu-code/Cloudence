"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { uploadFile, UploadError } from "@/lib/client-api";
import { MAX_UPLOAD_FILES, runUploadQueue } from "@/lib/upload-queue";
import { validateUploadFile } from "@/lib/upload-validation";
import { getUploadPlan, refreshWorkspace } from "@/lib/actions/file.actions";
import { activeWorkspaceAccount, beginWorkspaceMutation, invalidateBrowserWorkspace } from "@/lib/cache/browser-workspace";
import { changeWorkspaceFiles } from "@/lib/cache/optimistic-workspace";
import { getFileType } from "@/lib/utils";
import type { UploadDestination } from "@/lib/workspace-upload";
import { indexUploadedFile } from "@/lib/ocr/upload-events";

interface UploadEntry {
  id: string;
  file: File;
  url: string;
  controller: AbortController;
  progress: number;
  queued: boolean;
}

export function useFileUploader() {
  const router = useRouter();
  const { toast } = useToast();
  const [files, setFiles] = useState<UploadEntry[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const active = useRef(new Map<string, UploadEntry>());
  const busy = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    const uploads = active.current;
    return () => {
      mounted.current = false;
      for (const entry of uploads.values()) {
        entry.controller.abort();
        URL.revokeObjectURL(entry.url);
      }
      uploads.clear();
    };
  }, []);

  const uploadFiles = useCallback(
    async (acceptedFiles: File[], destination?: UploadDestination) => {
      if (busy.current || acceptedFiles.length === 0) return;
      if (acceptedFiles.length > MAX_UPLOAD_FILES) {
        toast({
          title: "Too many files",
          description: `Select up to ${MAX_UPLOAD_FILES} files at a time.`,
          className: "error-toast",
        });
        return;
      }
      busy.current = true;
      setIsUploading(true);
      // Capture before checking the plan: navigating during that request must
      // not change the destination of files already dropped or selected.
      const currentUrl = typeof window !== "undefined" && window.location?.href ? new URL(window.location.href) : undefined;
      const folderId = destination ? destination.folderId || undefined : currentUrl?.searchParams.get("folder") || undefined;
      const section = destination?.section || currentUrl?.pathname.split("/")[1];
      let uploadPlan: "free" | "50gb" | "100gb";
      try {
        uploadPlan = await getUploadPlan();
      } catch (error) {
        busy.current = false;
        setIsUploading(false);
        toast({
          title: "Could not check upload limit",
          description:
            error instanceof Error
              ? error.message
              : "Refresh the workspace and try again.",
          className: "error-toast",
        });
        return;
      }
      const entries = acceptedFiles.map((file) => ({
        id: crypto.randomUUID(),
        file,
        url: URL.createObjectURL(file),
        controller: new AbortController(),
        progress: 0,
        queued: true,
      }));
      entries.forEach((entry) => active.current.set(entry.id, entry));
      setFiles(entries);
      const results = { uploaded: 0, failed: 0, canceled: 0, skipped: 0 };
      let firstError = "";
      let stopped = false;

      try {
        await runUploadQueue(entries, async (entry) => {
          const { file } = entry;
          try {
            if (entry.controller.signal.aborted) {
              results.canceled++;
              return;
            }
            if (stopped) {
              results.skipped++;
              return;
            }
            const validationError = validateUploadFile(file, uploadPlan);
            if (validationError) {
              results.failed++;
              firstError ||= validationError;
              return;
            }

            const { type, extension } = getFileType(file.name);
            const fileSection = ({ document: "documents", image: "images", video: "media", audio: "media", other: "others" } as Record<string, string>)[type];
            if (folderId && section && fileSection !== section) {
              results.failed++;
              firstError ||= `${file.name} does not belong in this ${section} folder. Upload it in its own section.`;
              return;
            }
            const preview: CloudenceFile = { $id: `upload-${entry.id}`, name: file.name, type: type as FileType, extension, size: file.size, url: entry.url, folderId,
              isOwner: true, owner: { id: activeWorkspaceAccount() || "", fullName: "You", email: "" }, users: [], $createdAt: new Date().toISOString(), $updatedAt: new Date().toISOString() };
            const transaction = beginWorkspaceMutation(changeWorkspaceFiles([{ file: preview, insert: true }]), [`upload:${entry.id}`]);
            try {
              setFiles((previous) =>
                previous.map((item) =>
                  item.id === entry.id ? { ...item, queued: false } : item,
                ),
              );
              const uploaded = await uploadFile(file, {
                folderId,
                signal: entry.controller.signal,
                onProgress: (progress) =>
                  setFiles((previous) =>
                    previous.map((item) =>
                      item.id === entry.id ? { ...item, progress } : item,
                    ),
                  ),
              });
              transaction?.commit(changeWorkspaceFiles([{ file: preview, remove: true }, ...(uploaded?.$id ? [{ file: uploaded, insert: true }] : [])]));
              results.uploaded++;
              if (uploadPlan !== 'free' && uploaded?.$id) indexUploadedFile(uploaded);

              setFiles((prevFiles) =>
                prevFiles.filter((item) => item.id !== entry.id),
              );
            } catch (error) {
              transaction?.rollback();
              if (error instanceof Error && error.name === "AbortError") {
                results.canceled++;
                return;
              }
              results.failed++;
              firstError ||=
                error instanceof Error
                  ? error.message
                  : "Upload failed. Please try again.";
              if (error instanceof UploadError && error.status === 429) {
                stopped = true;
                firstError = error.message;
              }
            }
          } finally {
            active.current.delete(entry.id);
            URL.revokeObjectURL(entry.url);
            setFiles((previous) =>
              previous.filter((item) => item.id !== entry.id),
            );
          }
        });
      } finally {
        if (results.uploaded) {
          invalidateBrowserWorkspace();
          try {
            await refreshWorkspace();
          } catch {
            firstError ||= "Files uploaded, but the workspace could not refresh. Please reload shortly.";
          }
        }
        busy.current = false;
        setIsUploading(false);
        if (mounted.current) {
          if (results.uploaded) router.refresh();
          toast({
            title: results.failed
              ? "Some files could not be uploaded"
              : "Upload batch finished",
            description: `${results.uploaded} uploaded, ${results.failed} failed, ${results.canceled} canceled, ${results.skipped} skipped.${firstError ? ` ${firstError}` : ""}`,
            ...(results.failed ? { className: "error-toast" } : {}),
          });
        }
      }
    },
    [router, toast],
  );

  const { getRootProps, getInputProps, rootRef } = useDropzone({
    onDrop: (acceptedFiles) => uploadFiles(acceptedFiles),
    maxFiles: MAX_UPLOAD_FILES,
    disabled: isUploading,
    onDropRejected: () =>
      toast({
        title: "Selection rejected",
        description: `Select up to ${MAX_UPLOAD_FILES} files at a time.`,
        className: "error-toast",
      }),
  });

  const handleCancel = (
    event: React.MouseEvent<HTMLButtonElement>,
    entry: UploadEntry,
  ) => {
    event.stopPropagation();
    entry.controller.abort();
    if (entry.queued)
      setFiles((previous) => previous.filter((item) => item.id !== entry.id));
  };

  return { files, isUploading, getRootProps, getInputProps, handleCancel, rootRef, uploadFiles };
}
