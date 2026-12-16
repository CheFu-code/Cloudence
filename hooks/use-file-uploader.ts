"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useToast } from "@/hooks/use-toast";
import { checkUploadDuplicate, uploadFile, UploadError } from "@/lib/client-api";
import { createUploadBatch } from "@/lib/upload-deduplication";
import { MAX_UPLOAD_FILES, runUploadQueue } from "@/lib/upload-queue";
import { validateUploadFile } from "@/lib/upload-validation";
import { getUploadPlan, refreshWorkspace } from "@/lib/actions/file.actions";
import { activeWorkspaceAccount, beginWorkspaceMutation, invalidateWorkspaceQueries } from "@/lib/cache/browser-workspace";
import { uploadQueryPrefixes } from "@/lib/cache/workspace-invalidation";
import { useWorkspaceFeatures } from "@/components/WorkspacePlanProvider";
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
  checking?: boolean;
}

export function useFileUploader() {
  const features = useWorkspaceFeatures();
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
      const uploadAccount = activeWorkspaceAccount();
      const uploadIsCurrent = () => mounted.current && activeWorkspaceAccount() === uploadAccount;
      // Capture before checking the plan: navigating during that request must
      // not change the destination of files already dropped or selected.
      const currentUrl = typeof window !== "undefined" && window.location?.href ? new URL(window.location.href) : undefined;
      const folderId = destination ? destination.folderId || undefined : currentUrl?.searchParams.get("folder") || undefined;
      const section = destination?.section || currentUrl?.pathname.split("/")[1];
      let uploadPlan: "free" | "50gb" | "100gb";
      try {
        // UI prevalidation can reuse the layout entitlement; the upload endpoint
        // still independently checks the current plan, limits and quota.
        uploadPlan = features.uploadPlan ?? await getUploadPlan();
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
      if (!uploadIsCurrent()) {
        busy.current = false;
        if (mounted.current) setIsUploading(false);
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
      const results = { uploaded: 0, duplicates: 0, failed: 0, canceled: 0, skipped: 0 };
      const uploadBatch = createUploadBatch(checkUploadDuplicate);
      // Another tab/device may have upgraded or renewed the subscription. Check
      // once only when the cached plan would reject a file a higher tier permits.
      let recheckedPlan: Promise<typeof uploadPlan> | undefined = features.uploadPlan == null ? Promise.resolve(uploadPlan) : undefined;
      let firstDuplicate = "";
      const uploadedTypes = new Set<string>();
      let firstError = "";
      let stopped = false;

      try {
        await runUploadQueue(entries, async (entry) => {
          const { file } = entry;
          try {
            if (entry.controller.signal.aborted || !uploadIsCurrent()) {
              results.canceled++;
              return;
            }
            if (stopped) {
              results.skipped++;
              return;
            }
            let validationError = validateUploadFile(file, uploadPlan);
            if (validationError && uploadPlan !== '100gb' && !validateUploadFile(file, '100gb')) {
              try {
                uploadPlan = await (recheckedPlan ??= getUploadPlan());
                validationError = validateUploadFile(file, uploadPlan);
              } catch {
                validationError = 'Could not verify the current upload limit. Please try again.';
              }
            }
            if (entry.controller.signal.aborted || !uploadIsCurrent()) { results.canceled++; return; }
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
            try {
              setFiles(previous => previous.map(item => item.id === entry.id ? { ...item, checking: true } : item));
              const result = await uploadBatch(file, entry.controller.signal, async () => {
                if (!uploadIsCurrent()) throw new DOMException("Upload canceled.", "AbortError");
                const transaction = beginWorkspaceMutation(changeWorkspaceFiles([{ file: preview, insert: true }]), [`upload:${entry.id}`]);
                try {
                  setFiles((previous) =>
                    previous.map((item) =>
                      item.id === entry.id ? { ...item, queued: false, checking: false } : item,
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
                  if (uploaded.duplicate) transaction?.rollback({ revalidate: false });
                  else transaction?.commit(changeWorkspaceFiles([{ file: preview, remove: true }, ...(uploaded?.$id ? [{ file: uploaded, insert: true }] : [])]), { revalidate: false, broadcast: false });
                  return uploaded;
                } catch (error) {
                  transaction?.rollback();
                  throw error;
                }
              });
              if (result.duplicate) {
                results.duplicates++;
                firstDuplicate ||= file.name;
                return;
              }
              results.uploaded++;
              uploadedTypes.add(result.file.type);
              if (uploadIsCurrent() && uploadPlan !== 'free' && result.file.$id) indexUploadedFile(result.file);

              setFiles((prevFiles) =>
                prevFiles.filter((item) => item.id !== entry.id),
              );
            } catch (error) {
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
        if (results.uploaded && activeWorkspaceAccount() === uploadAccount) {
          try {
            await refreshWorkspace();
          } catch {
            firstError ||= "Files uploaded, but the workspace could not refresh. Please reload shortly.";
          }
          // One scoped refresh after the whole batch, after server tags expire.
          if (activeWorkspaceAccount() === uploadAccount)
            invalidateWorkspaceQueries(uploadQueryPrefixes([...uploadedTypes]));
        }
        busy.current = false;
        setIsUploading(false);
        if (uploadIsCurrent()) {
          toast({
            title: results.failed
              ? "Some files could not be uploaded"
              : results.duplicates && !results.uploaded && !results.canceled && !results.skipped
                ? results.duplicates === 1 ? "This file is already uploaded" : "These files are already uploaded"
              : "Upload batch finished",
            description: results.duplicates === 1 && !results.uploaded && !results.failed && !results.canceled && !results.skipped
              ? `${firstDuplicate} already exists in your Cloudence. No extra copy was saved.`
              : `${results.uploaded} uploaded, ${results.duplicates ? `${results.duplicates} already uploaded, ` : ""}${results.failed} failed, ${results.canceled} canceled, ${results.skipped} skipped.${firstError ? ` ${firstError}` : ""}`,
            ...(results.failed ? { className: "error-toast" } : {}),
          });
        }
      }
    },
    [features.uploadPlan, toast],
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
