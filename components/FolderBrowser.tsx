"use client";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFolders } from "@/hooks/use-folders";
import { folderHref, visibleFolders } from "@/lib/folder-view";
import { Folder, MoreVertical, Pencil, Plus, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

const FolderEditor = dynamic(() => import("./FolderEditor"), { ssr: false });

interface Props {
    section: string;
    folders: CloudenceFolder[];
    folderId?: string;
    offset: number;
    nextOffset?: number;
}

function folderCreatedDate(value: string) {
    return new Intl.DateTimeFormat("en-ZA", {
        day: "numeric",
        month: "short",
        year: "numeric",
    }).format(new Date(value));
}

export default function FolderBrowser({
    section,
    folders,
    folderId,
    offset,
    nextOffset,
}: Props) {
    const activeFolder = folders.find((folder) => folder.id === folderId);
    const editor = useFolders(section, folderId);
    const query = useSearchParams();
    const [folderQuery, setFolderQuery] = useState("");
    const [folderOrder, setFolderOrder] = useState("name-asc");
    const displayedFolders = useMemo(
        () => visibleFolders(folders, folderQuery, folderOrder),
        [folders, folderQuery, folderOrder],
    );
    const root = folderHref(section, query.toString());
    const location = (id: string, page = 0) =>
        folderHref(section, query.toString(), id, page);

    const folderActions = (folder: CloudenceFolder) => (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    disabled={editor.busy}
                    aria-label={`Folder actions for ${folder.name}`}
                    className="flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                    <MoreVertical className="size-4" aria-hidden="true" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => editor.begin(folder)}>
                    <Pencil aria-hidden="true" />
                    Rename
                </DropdownMenuItem>
                <DropdownMenuItem
                    onSelect={() => editor.begin(folder, true)}
                    className="text-red focus:text-red"
                >
                    <Trash2 aria-hidden="true" />
                    Delete
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );

    return (
        <section className="w-full space-y-5" aria-label="Folders">
            <nav
                aria-label="Folder breadcrumb"
                className="flex min-w-0 items-center gap-2 text-sm text-slate-500"
            >
                <Link
                    href="/dashboard"
                    className="hover:text-teal-700 hover:underline"
                >
                    Home
                </Link>
                <span aria-hidden="true">/</span>
                <Link
                    href={root}
                    prefetch={false}
                    className="capitalize text-teal-700 hover:underline"
                >
                    {section}
                </Link>
                {activeFolder && (
                    <>
                        <span aria-hidden="true">/</span>
                        <span
                            aria-current="page"
                            className="truncate font-medium text-slate-700"
                        >
                            {activeFolder.name}
                        </span>
                    </>
                )}
                {activeFolder && folderActions(activeFolder)}
            </nav>

            {editor.editing && (
                <FolderEditor editor={editor} section={section} />
            )}

            {!folderId && (
                <div className="space-y-3">
                    <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">
                            Folders
                        </h2>
                        <span className="text-sm text-slate-500">
                            {folders.length}{" "}
                            {folders.length === 1 ? "folder" : "folders"}
                        </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
                        {displayedFolders.map((folder) => (
                            <article
                                key={folder.id}
                                className="flex min-h-24 flex-col rounded-lg border border-slate-200 bg-white p-2.5 transition hover:border-teal-200 hover:shadow-sm"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <Link
                                        href={location(folder.id)}
                                        prefetch={false}
                                        className="flex size-7 shrink-0 items-center justify-center rounded-md bg-teal-50 text-teal-700 transition hover:bg-teal-100"
                                        aria-label={`Open folder ${folder.name}`}
                                    >
                                        <Folder
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </Link>
                                    {folderActions(folder)}
                                </div>
                                <Link
                                    href={location(folder.id)}
                                    prefetch={false}
                                    className="mt-1.5 truncate text-sm font-semibold text-slate-800 hover:text-teal-700"
                                    aria-label={`Open folder ${folder.name}`}
                                >
                                    {folder.name}
                                </Link>
                                <div className="mt-auto border-t border-slate-100 pt-1.5">
                                    <p className="text-[11px] text-slate-500">
                                        Created{" "}
                                        {folderCreatedDate(folder.createdAt)}
                                    </p>
                                </div>
                            </article>
                        ))}
                        <button
                            type="button"
                            disabled={editor.busy}
                            onClick={() => editor.begin()}
                            className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-50/50 px-2.5 text-xs font-medium text-teal-700 transition hover:border-teal-500 hover:bg-teal-50/70 disabled:opacity-50"
                        >
                            <span className="flex size-7 items-center justify-center rounded-full bg-white text-teal-700">
                                <Plus className="size-4" aria-hidden="true" />
                            </span>
                            Create new folder
                        </button>
                    </div>
                    {folderQuery.trim() && displayedFolders.length === 0 && (
                        <p className="text-sm text-slate-500">
                            No matching folders.
                        </p>
                    )}
                </div>
            )}

            {folderId && (offset > 0 || nextOffset !== undefined) && (
                <nav
                    aria-label="Folder pages"
                    className="flex items-center justify-between gap-3 text-sm text-teal-700"
                >
                    {offset > 0 ? (
                        <Link
                            href={location(folderId, Math.max(0, offset - 100))}
                            prefetch={false}
                        >
                            Previous files
                        </Link>
                    ) : (
                        <span />
                    )}
                    {nextOffset !== undefined && (
                        <Link
                            href={location(folderId, nextOffset)}
                            prefetch={false}
                        >
                            More files
                        </Link>
                    )}
                </nav>
            )}
        </section>
    );
}
