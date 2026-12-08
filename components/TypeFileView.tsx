"use client";

import React from "react";
import { useFileView } from "@/hooks/use-file-view";
import Sort from "@/components/Sort";
import Card from "@/components/Card";
import { ViewToggle } from "@/components/ViewToggle";
import { cn, convertFileSize } from "@/lib/utils";
import FolderBrowser from "@/components/FolderBrowser";
import { useFileSelection } from "@/hooks/use-file-selection";
import { MAX_BULK_MOVE } from "@/lib/folder-view";

interface TypeFileViewProps {
    type: string;
    files: CloudenceFile[];
    totalSize: number;
    initialSort?: string;
    folders?: CloudenceFolder[];
    folderId?: string;
    nextOffset?: number;
    offset?: number;
}

export default function TypeFileView({
    type,
    files,
    initialSort = "$createdAt-desc",
    folders = [],
    folderId,
    nextOffset,
    offset = 0,
}: TypeFileViewProps) {
    const {
        currentSort,
        currentView,
        setCurrentView,
        handleSortChange,
        sortedFiles,
    } = useFileView(files, initialSort);
    const visibleFiles = sortedFiles.filter((file) =>
        folderId ? file.folderId === folderId : !file.folderId,
    );
    const selection = useFileSelection(
        visibleFiles,
        `${folderId || "root"}:${offset}`,
    );
    return (
        <>
            <section className="w-full">
                <h1 className="h1 capitalize">{type}</h1>

                <div className="mt-3 flex flex-col items-stretch gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <p className="text-left text-sm text-slate-600">
                        Total shown:{" "}
                        <span className="font-semibold text-slate-900">
                            {convertFileSize(
                                visibleFiles.reduce(
                                    (size, file) => size + file.size,
                                    0,
                                ),
                            )}
                        </span>
                    </p>

                    <div className="flex w-full min-w-0 items-center gap-2 sm:gap-3 lg:w-auto">
                        <div className="flex min-w-0 flex-1 items-center gap-3 sm:flex-none">
                            <p className="hidden whitespace-nowrap text-sm text-slate-500 xl:block">
                                Sort this page:
                            </p>
                            <Sort
                                value={currentSort}
                                onSortChange={handleSortChange}
                            />
                        </div>

                        <ViewToggle
                            view={currentView}
                            onChange={setCurrentView}
                        />
                    </div>
                </div>
            </section>

            <FolderBrowser
                section={type}
                folders={folders}
                folderId={folderId}
                offset={offset}
                nextOffset={nextOffset}
            />
            {!folderId && (
                <div className="mt-7 w-full self-start border-t border-slate-200 pt-5 text-start">
                    <h2 className="text-base font-semibold text-slate-900">
                        All files
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                        Files outside folders.
                    </p>
                </div>
            )}

           

            {visibleFiles.length > 0 ? (
                <section
                    className={cn(
                        "mt-8 w-full",
                        currentView === "grid"
                            ? "grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4" // Grid classes
                            : "flex flex-col gap-4", // List classes
                    )}
                >
                    {visibleFiles.map((file: CloudenceFile) => (
                        <Card
                            key={file.$id}
                            file={file}
                            view={currentView}
                            folders={folders}
                            selection={
                                <input
                                    type="checkbox"
                                    aria-label={`Select ${file.name}`}
                                    checked={selection.selected.includes(
                                        file.$id,
                                    )}
                                    disabled={
                                        selection.busy ||
                                        (!selection.selected.includes(
                                            file.$id,
                                        ) &&
                                            selection.selected.length >=
                                                MAX_BULK_MOVE)
                                    }
                                    onChange={() => selection.toggle(file.$id)}
                                    className="size-4 shrink-0 accent-teal-700"
                                />
                            }
                        />
                    ))}
                </section>
            ) : (
                <p className="empty-list">
                    {folderId
                        ? "This folder has no files on this page. Move files here or upload files from this section."
                        : "No files outside folders on this page."}
                </p>
            )}
        </>
    );
}
