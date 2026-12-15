"use client";
import React from "react";
import { Button } from "@/components/ui/button";
import { cn, convertFileSize, getFileType } from "@/lib/utils";
import Image from "next/image";
import Thumbnail from "@/components/Thumbnail";
import { useFileUploader } from "@/hooks/use-file-uploader";
import { registerWorkspaceUploader } from "@/lib/workspace-upload";
import { CloudUpload, X } from "lucide-react";
import { motion } from "motion/react";
import {
    spring,
    useShouldReduceMotion,
    useTempoTransition,
} from "@animate-ui/react/utils/motion";

interface Props {
    className?: string;
}
const FileUploader = ({ className }: Props) => {
    const progressTransition = useTempoTransition(spring.selection);
    const reduceMotion = useShouldReduceMotion();
    const {
        files,
        isUploading,
        getRootProps,
        getInputProps,
        handleCancel,
        rootRef,
        uploadFiles,
    } = useFileUploader();
    React.useEffect(
        () =>
            registerWorkspaceUploader({
                element: () => rootRef.current,
                busy: () => isUploading,
                upload: uploadFiles,
            }),
        [rootRef, isUploading, uploadFiles],
    );
    return (
        <>
            <div {...getRootProps()} className="cursor-pointer">
                <input {...getInputProps()} />
                <Button
                    type="button"
                    data-workspace-upload-trigger
                    data-ui-sound="open"
                    disabled={isUploading}
                    className={cn("uploader-button", className)}
                >
                    <Image
                        src="/assets/icons/upload.svg"
                        alt="upload"
                        width={24}
                        height={24}
                    />{" "}
                    <p>{isUploading ? "Uploading..." : "Upload"}</p>
                </Button>
            </div>
            {files.length > 0 && (
                <section
                    className="uploader-preview-list"
                    aria-label="File uploads"
                >
                    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-3 py-2.5">
                        <h2 className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                            <CloudUpload
                                className="size-4 text-teal-600"
                                aria-hidden="true"
                            />
                            Uploads
                        </h2>
                        <p
                            className="text-[11px] tabular-nums text-slate-500"
                            role="status"
                        >
                            {files.length} remaining
                        </p>
                    </div>
                    <ul
                        className="min-h-0 overflow-y-auto overscroll-contain"
                        style={{ maxHeight: "min(45dvh, 320px)" }}
                    >
                        {files.map((entry) => {
                            const { file } = entry;
                            const { type, extension } = getFileType(file.name);
                            const progress = Math.min(
                                100,
                                Math.max(0, entry.progress),
                            );
                            const saving = !entry.queued && progress >= 100;
                            const status = entry.checking
                                ? "Getting ready..."
                                : entry.queued
                                ? "Queued"
                                : saving
                                  ? "Saving file..."
                                  : `${Math.round(progress)}% uploaded`;

                            return (
                                <li
                                    key={entry.id}
                                    className="uploader-preview-item"
                                >
                                    <Thumbnail
                                        type={type}
                                        extension={extension}
                                        url={entry.url}
                                        className="!size-9 !min-w-9 !rounded-lg !bg-slate-50"
                                        imageClassName="!size-5"
                                    />

                                    <div className="min-w-0 flex-1">
                                        <div className="mb-1.5 flex min-w-0 items-center justify-between gap-2">
                                            <p
                                                title={file.name}
                                                className="min-w-0 truncate text-xs font-medium leading-4 text-slate-800"
                                            >
                                                {file.name}
                                            </p>
                                            <span className="shrink-0 text-[10px] tabular-nums text-slate-400">
                                                {convertFileSize(file.size)}
                                            </span>
                                        </div>
                                        <progress
                                            className="sr-only"
                                            max={100}
                                            value={
                                                saving
                                                    ? undefined
                                                    : entry.queued
                                                      ? 0
                                                      : progress
                                            }
                                            aria-valuetext={status}
                                            aria-label={
                                                saving
                                                    ? `Saving ${file.name}`
                                                    : `Upload progress for ${file.name}`
                                            }
                                        />
                                        <div
                                            className="h-1 overflow-hidden rounded-full bg-slate-100"
                                            aria-hidden="true"
                                        >
                                            <motion.div
                                                initial={false}
                                                animate={{
                                                    scaleX: saving
                                                        ? 0.45
                                                        : entry.queued
                                                          ? 0
                                                          : progress / 100,
                                                    x: saving
                                                        ? ["-120%", "320%"]
                                                        : "0%",
                                                }}
                                                transition={
                                                    reduceMotion
                                                        ? { duration: 0 }
                                                        : saving
                                                          ? {
                                                              duration: 1.6,
                                                                ease: "linear",
                                                                repeat: Infinity,
                                                            }
                                                          : progressTransition
                                                }
                                                className={cn(
                                                    "h-full w-full origin-left rounded-full",
                                                    saving
                                                        ? "bg-teal-400"
                                                        : "bg-teal-600",
                                                )}
                                            />
                                        </div>
                                        <p className="mt-1 text-[10px] tabular-nums leading-4 text-slate-500">
                                            {status}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={entry.progress >= 100}
                                        aria-label={`Cancel upload of ${file.name}`}
                                        title={
                                            saving
                                                ? "Finishing upload"
                                                : "Cancel upload"
                                        }
                                        data-ui-sound="close"
                                        onClick={(event) =>
                                            handleCancel(event, entry)
                                        }
                                        className="flex size-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:cursor-not-allowed disabled:opacity-30"
                                    >
                                        <X
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}
        </>
    );
};

export default FileUploader;
