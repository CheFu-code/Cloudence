"use client";

import { folderColor } from "@/lib/folder-colors";
import { folderHref } from "@/lib/folder-view";
import { Folder, Pin, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useBookmarks } from "./BookmarkProvider";
import { WorkspaceSkeleton } from "./WorkspaceSkeleton";

export default function PinnedFoldersView() {
    const bookmarks = useBookmarks();
    const [search, setSearch] = useState("");
    const needle = search.trim().toLowerCase();
    const folders =
        bookmarks.data?.folders.filter((folder) =>
            `${folder.name} ${folder.section}`.toLowerCase().includes(needle),
        ) || [];

    return (
        <div className="page-container">
            <header className="w-full">
                <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                    Pinned folders
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                    Your shortcuts, all in one place.
                </p>
            </header>
            <label className="flex w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 sm:max-w-sm">
                <Search
                    className="size-4 shrink-0 text-slate-400"
                    aria-hidden="true"
                />
                <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    aria-label="Search pinned folders"
                    placeholder="Find a pinned folder..."
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
            </label>
            {bookmarks.error && (
                <div
                    role="alert"
                    className="w-full rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
                >
                    {bookmarks.error}{" "}
                    <button
                        type="button"
                        onClick={bookmarks.retry}
                        className="font-semibold underline"
                    >
                        Retry
                    </button>
                </div>
            )}
            {!bookmarks.data && !bookmarks.error && <WorkspaceSkeleton />}
            {bookmarks.data && (
                <section className="w-full" aria-label="All pinned folders">
                    <p role="status" className="mb-3 text-xs text-slate-500">
                        {folders.length}{" "}
                        {folders.length === 1 ? "folder" : "folders"}
                        {needle ? " found" : " pinned"}
                    </p>
                    <ul className="space-y-2">
                        {folders.map((folder) => (
                            <li
                                key={folder.id}
                                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2"
                            >
                                <Link
                                    prefetch={false}
                                    href={folderHref(
                                        folder.section,
                                        "",
                                        folder.id,
                                    )}
                                    className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-2 hover:bg-slate-50"
                                >
                                    <Folder
                                        className="size-5 shrink-0"
                                        style={{
                                            color: folderColor(folder.color),
                                            fill: `${folderColor(folder.color)}22`,
                                        }}
                                        aria-hidden="true"
                                    />
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-medium text-slate-800">
                                            {folder.name}
                                        </span>
                                        <span className="block text-[11px] capitalize text-slate-500">
                                            {folder.section}
                                        </span>
                                    </span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={() =>
                                        bookmarks.toggle("pinned", folder)
                                    }
                                    disabled={
                                        folder.pending ||
                                        bookmarks.pending.has(
                                            `pinned:${folder.id}`,
                                        )
                                    }
                                    aria-label={`Unpin ${folder.name}`}
                                    title={`Unpin ${folder.name}`}
                                    className="flex size-9 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 disabled:opacity-50"
                                >
                                    <Pin
                                        className="size-4"
                                        style={{
                                            color: folderColor(folder.color),
                                        }}
                                        aria-hidden="true"
                                    />
                                </button>
                            </li>
                        ))}
                    </ul>
                    {!folders.length && (
                        <div className="rounded-xl border border-dashed border-slate-200 px-4 py-12 text-center">
                            <Pin
                                className="mx-auto mb-3 size-6 text-teal-500"
                                aria-hidden="true"
                            />
                            <h2 className="text-sm font-medium text-slate-800">
                                {needle
                                    ? "No matching folders"
                                    : "No pinned folders yet"}
                            </h2>
                            <p className="mt-2 text-xs text-slate-500">
                                {needle
                                    ? "Try another folder name or category."
                                    : "Pin a folder from its options menu to find it here."}
                            </p>
                        </div>
                    )}
                </section>
            )}
        </div>
    );
}
