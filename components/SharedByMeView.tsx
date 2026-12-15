"use client";

import { useSharedByMe } from "@/hooks/use-shared-by-me";
import { folderColor } from "@/lib/folder-colors";
import { folderHref } from "@/lib/folder-view";
import {
    fileRecipients,
    folderRecipients,
    isOutgoingFile,
    linkStatus,
    sharingExpiry,
    type SharingView,
} from "@/lib/shared-by-me";
import { cn } from "@/lib/utils";
import { Folder, Link2, RefreshCw, Search, Send, Unlink } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import LazyFileActions from "./LazyFileActions";
import { WorkspaceSkeleton } from "./WorkspaceSkeleton";
import { SharingRecipients } from "./shared-by-me/SharingRecipients";
import { SharingStatus } from "./shared-by-me/SharingStatus";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "./ui/dialog";

const FolderSharingEditor = dynamic(
    () => import("./folders/FolderSharingEditor"),
    { ssr: false },
);
const FileLibraryManager = dynamic(() => import("./FileLibraryManager"), {
    ssr: false,
});
const views = [
    { id: "files", label: "Files" },
    { id: "folders", label: "Folders" },
    { id: "links", label: "Protected links" },
] as const;

export default function SharedByMeView() {
    const params = useSearchParams();
    const view: SharingView =
        params.get("view") === "links"
            ? "links"
            : params.get("view") === "folders"
              ? "folders"
              : "files";
    const rawCursor = params.get("cursor") || "";
    const cursor = /^[a-zA-Z0-9_-]{1,128}$/.test(rawCursor) ? rawCursor : "";
    const sharing = useSharedByMe(view, cursor);
    const [search, setSearch] = useState("");
    const [folder, setFolder] = useState<CloudenceFolder | null>(null);
    const [linkFile, setLinkFile] = useState<CloudenceFile | null>(null);
    const needle = search.trim().toLowerCase();
    const data = sharing.data;
    const folders = data?.folders || [];
    const files =
        data?.documents.filter(
            (file) =>
                isOutgoingFile(file, folders) &&
                `${file.name} ${fileRecipients(file, folders)
                    .map((value) => value.email)
                    .join(" ")}`
                    .toLowerCase()
                    .includes(needle),
        ) || [];
    const sharedFolders = folders.filter(
        (folder) =>
            folder.sharedWith?.length &&
            `${folder.name} ${folder.sharedWith.join(" ")}`
                .toLowerCase()
                .includes(needle),
    );
    const links =
        data?.links.filter((link) =>
            `${data.documents.find((file) => file.$id === link.fileId)?.name || link.fileName} ${link.status} ${link.id}`
                .toLowerCase()
                .includes(needle),
        ) || [];
    const count =
        view === "files"
            ? files.length
            : view === "folders"
              ? sharedFolders.length
              : links.length;
    return (
        <div className="page-container">
            <header className="flex w-full items-start justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                        Shared by me
                    </h1>
                    <p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">
                        Manage who can access your files, shared folders and
                        protected links.
                    </p>
                </div>
                <button
                    type="button"
                    disabled={sharing.refreshing}
                    onClick={() => sharing.refresh().catch(() => undefined)}
                    aria-label="Refresh sharing dashboard"
                    title="Refresh sharing dashboard"
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                >
                    <RefreshCw
                        className={cn(
                            "size-4",
                            sharing.refreshing && "workspace-spinner",
                        )}
                        aria-hidden="true"
                    />
                </button>
            </header>
            <nav
                aria-label="Sharing views"
                className="flex w-full gap-1 overflow-x-auto border-b border-slate-200 pb-2"
            >
                {views.map((item) => (
                    <Link
                        prefetch={false}
                        key={item.id}
                        href={`/shared-by-me?view=${item.id}`}
                        aria-current={view === item.id ? "page" : undefined}
                        className={cn(
                            "shrink-0 rounded-lg px-3 py-2 text-xs font-medium",
                            view === item.id
                                ? "bg-teal-50 text-teal-800"
                                : "text-slate-500 hover:bg-slate-50",
                        )}
                    >
                        {item.label}
                    </Link>
                ))}
            </nav>
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
                <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 sm:max-w-sm">
                    <Search
                        className="size-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                    />
                    <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        aria-label="Search sharing on this page"
                        placeholder="Find a file, folder or person on this page…"
                        className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                    />
                </label>
                {data && (
                    <p className="text-[11px] text-slate-500">
                        {count} {count === 1 ? "item" : "items"} on this page
                    </p>
                )}
            </div>
            {sharing.error && (
                <div
                    role="alert"
                    className="w-full rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
                >
                    {sharing.error}{" "}
                    <button
                        type="button"
                        onClick={() => sharing.refresh().catch(() => undefined)}
                        className="font-semibold underline"
                    >
                        Retry
                    </button>
                </div>
            )}
            {!data && !sharing.error && <WorkspaceSkeleton />}
            {data && (
                <section
                    className="w-full space-y-3"
                    aria-label={`${view === "links" ? "Protected links" : view === "folders" ? "Shared folders" : "Shared files"} management`}
                >
                    {view === "files" && (
                        <>
                            <p className="text-[11px] leading-5 text-slate-500">
                                Recipients can view and download. Folder access
                                and individual file shares are independent.
                                Protected-link statuses and activity are in the
                                Protected links view.
                            </p>
                            {files.map((file) => (
                                <article
                                    key={file.$id}
                                    data-file-id={file.$id}
                                    className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4"
                                >
                                    <div className="flex min-w-0 items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <a
                                                href={file.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="break-all text-sm font-semibold text-slate-800 hover:text-teal-700"
                                            >
                                                {file.name}
                                            </a>
                                            <p className="mt-1 text-[10px] text-slate-500">
                                                Viewer · Download activity not
                                                recorded for direct shares
                                            </p>
                                        </div>
                                        <LazyFileActions file={file} />
                                    </div>
                                    <SharingRecipients
                                        recipients={fileRecipients(
                                            file,
                                            folders,
                                        )}
                                        disabled={
                                            file.pending ||
                                            sharing.pending.has(
                                                `file:${file.$id}`,
                                            )
                                        }
                                        onRemove={(email, inherited) =>
                                            sharing.removeAccess(
                                                file,
                                                email,
                                                inherited,
                                            )
                                        }
                                        onManageFolder={setFolder}
                                    />
                                    {file.hasProtectedLinks && (
                                        <button
                                            type="button"
                                            onClick={() => setLinkFile(file)}
                                            className="mt-1 flex items-center gap-1.5 py-1 text-xs font-medium text-teal-700 hover:underline"
                                        >
                                            <Link2
                                                className="size-3.5"
                                                aria-hidden="true"
                                            />
                                            Manage protected links
                                        </button>
                                    )}
                                </article>
                            ))}
                        </>
                    )}
                    {view === "folders" &&
                        sharedFolders.map((folder) => (
                            <article
                                key={folder.id}
                                className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <Link
                                        prefetch={false}
                                        href={folderHref(
                                            folder.section,
                                            "",
                                            folder.id,
                                        )}
                                        className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-800 hover:underline"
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
                                        <span className="truncate">
                                            {folder.name}
                                        </span>
                                    </Link>
                                    <button
                                        type="button"
                                        disabled={folder.pending}
                                        onClick={() => setFolder(folder)}
                                        className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-teal-800 hover:bg-teal-50 disabled:opacity-50"
                                    >
                                        Manage access
                                    </button>
                                </div>
                                <SharingRecipients
                                    recipients={folderRecipients(folder)}
                                />
                                <p className="text-[10px] text-slate-500">
                                    Viewer · No expiry · Includes new files you
                                    own · Download activity not recorded
                                </p>
                            </article>
                        ))}
                    {view === "links" && (
                        <>
                            <p className="text-[11px] leading-5 text-slate-500">
                                Anyone with a protected link and its password
                                can download. Sessions count successful unlocks,
                                not completed transfers. Link URLs are only
                                shown when created.
                            </p>
                            {links.map((link) => {
                                const file = data.documents.find(
                                    (file) => file.$id === link.fileId,
                                );
                                const name = file?.name || link.fileName;
                                const status = linkStatus(link);
                                return (
                                    <article
                                        key={link.id}
                                        className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <h2 className="break-all text-sm font-semibold text-slate-800">
                                                    {name}
                                                </h2>
                                                <p className="mt-1 text-[10px] text-slate-400">
                                                    Link {link.id.slice(0, 10)}
                                                </p>
                                            </div>
                                            <SharingStatus
                                                status={
                                                    !file && status === "active"
                                                        ? "unavailable"
                                                        : status
                                                }
                                            />
                                        </div>
                                        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-4">
                                            <div>
                                                <dt className="text-[10px] text-slate-500">
                                                    Who has access
                                                </dt>
                                                <dd className="mt-1 text-slate-700">
                                                    Link + password holders
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-[10px] text-slate-500">
                                                    Permission
                                                </dt>
                                                <dd className="mt-1 text-slate-700">
                                                    Download only
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-[10px] text-slate-500">
                                                    Expires
                                                </dt>
                                                <dd className="mt-1 text-slate-700">
                                                    {link.expiresAt
                                                        ? sharingExpiry(
                                                              link.expiresAt,
                                                          )
                                                        : "Unavailable"}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-[10px] text-slate-500">
                                                    Download sessions
                                                </dt>
                                                <dd className="mt-1 font-medium text-slate-700">
                                                    {link.downloads} /{" "}
                                                    {link.maxDownloads}
                                                </dd>
                                            </div>
                                        </dl>
                                        <div className="mt-3 flex flex-wrap justify-end gap-2">
                                            {file && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setLinkFile(file)
                                                    }
                                                    className="rounded-lg px-2.5 py-1.5 text-xs text-teal-800 hover:bg-teal-50"
                                                >
                                                    Manage links
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                disabled={
                                                    link.revoked ||
                                                    link.pending ||
                                                    sharing.pending.has(
                                                        `protected-link:${link.id}`,
                                                    )
                                                }
                                                data-ui-sound="remove"
                                                onClick={() =>
                                                    sharing.revokeLink(link)
                                                }
                                                aria-label={`Revoke link ${link.id.slice(0, 10)} for ${link.fileName}`}
                                                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                                            >
                                                <Unlink
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                {link.revoked
                                                    ? "Revoked"
                                                    : "Revoke link"}
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}
                        </>
                    )}
                    {!count && (
                        <div className="rounded-xl border border-dashed border-slate-200 px-4 py-12 text-center">
                            <Send
                                className="mx-auto mb-3 size-7 text-teal-500"
                                aria-hidden="true"
                            />
                            <h2 className="text-sm font-medium text-slate-800">
                                {needle
                                    ? "No matches on this page"
                                    : cursor || data.nextCursor
                                      ? "No shared items on this page"
                                      : "Nothing shared here yet"}
                            </h2>
                            <p className="mt-2 text-xs text-slate-500">
                                {needle
                                    ? "Try another name or email address."
                                    : data.nextCursor
                                      ? "Continue to the next page to review more of your files."
                                      : "Share a file or folder from its options menu, or create a protected link on Pro Plus."}
                            </p>
                        </div>
                    )}
                    {(cursor || data.nextCursor) && (
                        <nav
                            aria-label="Sharing dashboard pages"
                            className="flex justify-between gap-3 text-xs text-teal-700"
                        >
                            {cursor ? (
                                <Link
                                    prefetch={false}
                                    href={`/shared-by-me?view=${view}`}
                                >
                                    First page
                                </Link>
                            ) : (
                                <span />
                            )}
                            {data.nextCursor && (
                                <Link
                                    prefetch={false}
                                    href={`/shared-by-me?view=${view}&cursor=${encodeURIComponent(data.nextCursor)}`}
                                >
                                    More items
                                </Link>
                            )}
                        </nav>
                    )}
                </section>
            )}
            {folder && (
                <FolderSharingEditor
                    folder={folder}
                    onClose={() => setFolder(null)}
                />
            )}
            <Dialog
                open={Boolean(linkFile)}
                onOpenChange={(open) => {
                    if (!open) setLinkFile(null);
                }}
            >
                {linkFile && (
                    <DialogContent className="max-h-[85dvh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Protected links</DialogTitle>
                            <DialogDescription className="break-all">
                                Manage links for {linkFile.name}.
                            </DialogDescription>
                        </DialogHeader>
                        <FileLibraryManager file={linkFile} mode="links" />
                    </DialogContent>
                )}
            </Dialog>
        </div>
    );
}
