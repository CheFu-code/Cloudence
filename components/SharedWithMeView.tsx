"use client";

import { useFileView } from "@/hooks/use-file-view";
import { useWorkspaceQuery } from "@/hooks/use-workspace-query";
import { useZipDownload } from "@/hooks/use-zip-download";
import { readSharedWithMe } from "@/lib/cache/workspace-reads";
import { unwrapWorkspace } from "@/lib/cache/workspace-resources";
import { folderColor } from "@/lib/folder-colors";
import {
    activeReceivedFiles,
    isSharedWithMeListing,
} from "@/lib/shared-with-me";
import { cn } from "@/lib/utils";
import {
    FileArchive,
    Folder,
    RefreshCw,
    Search,
    UsersRound,
} from "lucide-react";
import { WorkspaceLink } from "./WorkspaceLink";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import Card from "./Card";
import LazyFileActions from "./LazyFileActions";
import { ViewToggle } from "./ViewToggle";
import { useWorkspaceAccount } from "./WorkspaceCacheProvider";
import { WorkspaceSkeleton } from "./WorkspaceSkeleton";

export default function SharedWithMeView() {
    const account = useWorkspaceAccount();
    const params = useSearchParams();
    const rawCursor = params.get("cursor") || "";
    const cursor = /^[a-zA-Z0-9_-]{1,128}$/.test(rawCursor) ? rawCursor : "";
    const folderCursor = params.get("folderCursor") || "";
    const folderId = params.get("folder") || "";
    const loader = useCallback(
        async () =>
            unwrapWorkspace(
                await readSharedWithMe(account, cursor, folderCursor, folderId),
            ),
        [account, cursor, folderCursor, folderId],
    );
    const query = useWorkspaceQuery(
        `shared-with-me:${JSON.stringify({ cursor, folderCursor, folderId })}`,
        loader,
        isSharedWithMeListing,
    );
    const zip = useZipDownload();
    const [search, setSearch] = useState("");
    const files = activeReceivedFiles(query.data?.documents || []);
    const { currentView, setCurrentView, sortedFiles } = useFileView(
        files,
        "$createdAt-desc",
    );
    const needle = search.trim().toLowerCase();
    const displayed = sortedFiles.filter((file) =>
        `${file.name} ${file.owner.fullName}`.toLowerCase().includes(needle),
    );
    const folders = (query.data?.sharedFolders || []).filter((folder) =>
        folder.name.toLowerCase().includes(needle),
    );
    const pageHref = (filePage: string, folderPage: string) => {
        const next = new URLSearchParams();
        if (folderId) next.set("folder", folderId);
        if (filePage) next.set("cursor", filePage);
        if (folderPage) next.set("folderCursor", folderPage);
        return `/shared-with-me${next.size ? `?${next}` : ""}`;
    };
    return (
        <div className="page-container">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                    {folderId && (
                        <WorkspaceLink
                            href="/shared-with-me"
                            className="mb-2 inline-block text-xs text-teal-700 hover:underline"
                        >
                            Shared with me /
                        </WorkspaceLink>
                    )}
                    <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                        <span className="min-w-0 truncate">
                            {query.data?.sharedFolder?.name || "Shared with me"}
                        </span>
                    </h1>
                    <p className="mt-1 text-xs text-slate-500">
                        {folderId
                            ? "Shared folder · View-only access"
                            : "Files and folders other people have shared with you."}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {query.data?.sharedFolder && (
                        <button
                            type="button"
                            disabled={zip.preparing}
                            onClick={() => zip.download({ folderId })}
                            className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs text-teal-800 disabled:opacity-50"
                        >
                            <FileArchive
                                className="size-4"
                                aria-hidden="true"
                            />
                            {zip.preparing ? "Preparing…" : "Download ZIP"}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => query.refresh().catch(() => undefined)}
                        aria-label="Refresh shared files"
                        title="Refresh shared files"
                        className="flex size-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                    >
                        <RefreshCw className="size-4" aria-hidden="true" />
                    </button>
                    <ViewToggle view={currentView} onChange={setCurrentView} />
                </div>
            </header>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 sm:max-w-sm">
                <Search
                    className="size-4 shrink-0 text-slate-400"
                    aria-hidden="true"
                />
                <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    aria-label="Find shared items on this page"
                    placeholder="Find a file, folder or owner on this page…"
                    className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                />
            </label>
            {query.error && (
                <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
                >
                    {query.error}{" "}
                    <button
                        type="button"
                        onClick={() => query.refresh().catch(() => undefined)}
                        className="font-semibold underline"
                    >
                        Retry
                    </button>
                </div>
            )}
            {!query.data && !query.error && <WorkspaceSkeleton />}
            {query.data && (
                <>
                    {!folderId &&
                        (folders.length > 0 ||
                            query.data.nextFolderCursor ||
                            folderCursor) && (
                            <section
                                className="w-full space-y-2"
                                aria-label="Shared folders"
                            >
                                <h2 className="text-xs font-semibold text-slate-600">
                                    Folders
                                </h2>
                                <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,14rem)]">
                                    {folders.map((folder) => (
                                        <WorkspaceLink
                                            key={folder.id}
                                            href={`/shared-with-me?folder=${encodeURIComponent(folder.id)}`}
                                            className="flex min-h-14 min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                                        >
                                            <Folder
                                                className="size-5 shrink-0"
                                                style={{
                                                    color: folderColor(
                                                        folder.color,
                                                    ),
                                                    fill: `${folderColor(folder.color)}22`,
                                                }}
                                                aria-hidden="true"
                                            />
                                            <div className="min-w-0">
                                                <p className="truncate text-xs font-medium text-slate-700">
                                                    {folder.name}
                                                </p>
                                                <p className="mt-0.5 text-[10px] text-slate-500">
                                                    View only
                                                </p>
                                            </div>
                                        </WorkspaceLink>
                                    ))}
                                </div>
                                {(folderCursor ||
                                    query.data.nextFolderCursor) && (
                                    <nav
                                        aria-label="Shared folder pages"
                                        className="flex justify-between gap-3 text-xs text-teal-700"
                                    >
                                        {folderCursor ? (
                                            <WorkspaceLink href={pageHref(cursor, "")}>
                                                First folders
                                            </WorkspaceLink>
                                        ) : (
                                            <span />
                                        )}
                                        {query.data.nextFolderCursor && (
                                            <WorkspaceLink
                                                href={pageHref(
                                                    cursor,
                                                    query.data.nextFolderCursor,
                                                )}
                                            >
                                                More shared folders
                                            </WorkspaceLink>
                                        )}
                                    </nav>
                                )}
                            </section>
                        )}
                    {displayed.length > 0 && (
                        <h2 className="text-xs font-semibold text-slate-600">
                            {folderId ? "Folder files" : "Files"}
                        </h2>
                    )}
                    <div
                        data-view={currentView}
                        className={cn(
                            "workspace-files w-full",
                            currentView === "grid"
                                ? "grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5"
                                : "flex flex-col gap-1",
                        )}
                    >
                        {displayed.map((file) => (
                            <div
                                key={file.$id}
                                className="min-w-0 [&>.workspace-file]:!h-auto"
                            >
                                <Card
                                    file={file}
                                    actions={<LazyFileActions file={file} />}
                                />
                                <p className="truncate px-3 py-1 text-[10px] text-slate-500">
                                    Shared by{" "}
                                    {file.owner.fullName ||
                                        "a workspace member"}
                                </p>
                            </div>
                        ))}
                    </div>
                    {!displayed.length && !folders.length && (
                        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-white/50 px-4 py-12 text-center">
                            <UsersRound
                                className="mb-1 size-8 text-teal-500"
                                aria-hidden="true"
                            />
                            <h2 className="text-sm font-medium text-slate-800">
                                {needle
                                    ? "No matching items"
                                    : folderId
                                      ? "This shared folder is empty"
                                      : cursor || folderCursor
                                        ? "No active shares on this page"
                                        : "Nothing shared with you yet"}
                            </h2>
                            <p className="max-w-sm text-xs leading-5 text-slate-500">
                                {needle
                                    ? "Try a different name."
                                    : folderId
                                      ? "Files the owner adds to this folder will appear here."
                                      : "Files and folders shared with your account appear here. Expired and removed shares are excluded."}
                            </p>
                        </div>
                    )}
                    {(cursor || query.data.nextCursor) && (
                        <nav
                            aria-label="Shared files pages"
                            className="flex justify-between gap-3 text-xs text-teal-700"
                        >
                            {cursor ? (
                                <WorkspaceLink href={pageHref("", folderCursor)}>
                                    First files
                                </WorkspaceLink>
                            ) : (
                                <span />
                            )}
                            {query.data.nextCursor && (
                                <WorkspaceLink
                                    href={pageHref(
                                        query.data.nextCursor,
                                        folderCursor,
                                    )}
                                >
                                    More files
                                </WorkspaceLink>
                            )}
                        </nav>
                    )}
                </>
            )}
        </div>
    );
}
