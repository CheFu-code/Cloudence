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
import {
    Folder,
    Info,
    Link2,
    RefreshCw,
    Search,
    Send,
    Settings2,
    Unlink,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import LazyFileActions from "./LazyFileActions";
import { WorkspaceSkeleton } from "./WorkspaceSkeleton";
import { SharingRecipients } from "./shared-by-me/SharingRecipients";
import { SharingStatus } from "./shared-by-me/SharingStatus";
import { SharedFileThumbnail } from "./shared-by-me/SharedFileThumbnail";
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
                    <p className="mt-1 text-xs text-slate-500">
                        Manage access to your shared items.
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
            <div className="flex w-full flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5 sm:gap-3">
                <nav
                    aria-label="Sharing views"
                    className="flex shrink-0 gap-0.5"
                >
                    {views.map((item) => (
                        <Link
                            prefetch={false}
                            key={item.id}
                            href={`/shared-by-me?view=${item.id}`}
                            aria-current={view === item.id ? "page" : undefined}
                            className={cn(
                                "shrink-0 rounded-lg px-2.5 py-2 text-xs font-medium",
                                view === item.id
                                    ? "bg-teal-50 text-teal-800"
                                    : "text-slate-500 hover:bg-slate-50",
                            )}
                        >
                            {item.label}
                        </Link>
                    ))}
                </nav>
                <label className="order-3 flex min-w-0 basis-full items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 sm:order-none sm:ml-auto sm:max-w-xs sm:flex-1 sm:basis-auto">
                    <Search
                        className="size-4 shrink-0 text-slate-400"
                        aria-hidden="true"
                    />
                    <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        aria-label="Search sharing on this page"
                        placeholder="Find a name or person…"
                        className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                    />
                </label>
                {data && (
                    <p className="ml-auto shrink-0 pr-2 text-[11px] tabular-nums text-slate-500 sm:ml-0">
                        {count} {count === 1 ? "item" : "items"}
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
                    {count > 0 && (
                        <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
                            {view === "files" && (
                                <>
                                    {files.map((file) => (
                                        <article
                                            key={file.$id}
                                            data-file-id={file.$id}
                                            className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-2.5 px-3 py-2.5 sm:grid-cols-[2rem_minmax(0,1fr)_auto_auto] sm:gap-x-3 sm:px-4 sm:py-3"
                                        >
                                            <SharedFileThumbnail file={file} />
                                            <div className="col-start-2 row-start-1 flex min-w-0 items-center gap-1.5">
                                                <a
                                                    href={file.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    title={file.name}
                                                    className="truncate text-xs font-medium text-slate-800 hover:text-teal-700 hover:underline sm:text-sm"
                                                >
                                                    {file.name}
                                                </a>
                                                {file.hasProtectedLinks && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setLinkFile(file)
                                                        }
                                                        aria-label={`Manage protected links for ${file.name}`}
                                                        title="Manage protected links"
                                                        className="flex size-8 shrink-0 items-center justify-center rounded-md text-teal-700 hover:bg-teal-50"
                                                    >
                                                        <Link2
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                )}
                                            </div>
                                            <div className="col-start-3 row-start-1 flex items-center sm:col-start-4">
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
                                        </article>
                                    ))}
                                </>
                            )}
                            {view === "folders" &&
                                sharedFolders.map((folder) => (
                                    <article
                                        key={folder.id}
                                        className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-2.5 px-3 py-2.5 sm:grid-cols-[2rem_minmax(0,1fr)_auto_auto] sm:gap-x-3 sm:px-4 sm:py-3"
                                    >
                                        <span
                                            className="col-start-1 row-start-1 flex size-8 items-center justify-center rounded-lg"
                                            style={{
                                                backgroundColor: `${folderColor(folder.color)}12`,
                                            }}
                                        >
                                            <Folder
                                                className="size-4"
                                                style={{
                                                    color: folderColor(
                                                        folder.color,
                                                    ),
                                                    fill: `${folderColor(folder.color)}22`,
                                                }}
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <Link
                                            prefetch={false}
                                            href={folderHref(
                                                folder.section,
                                                "",
                                                folder.id,
                                            )}
                                            title={folder.name}
                                            className="col-start-2 row-start-1 min-w-0 truncate text-xs font-medium text-slate-800 hover:text-teal-700 hover:underline sm:text-sm"
                                        >
                                            {folder.name}
                                        </Link>
                                        <button
                                            type="button"
                                            disabled={folder.pending}
                                            onClick={() => setFolder(folder)}
                                            aria-label={`Manage access to ${folder.name}`}
                                            title="Manage access"
                                            className="col-start-3 row-start-1 flex size-8 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-teal-50 hover:text-teal-700 disabled:opacity-50 sm:col-start-4"
                                        >
                                            <Settings2
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </button>
                                        <SharingRecipients
                                            recipients={folderRecipients(
                                                folder,
                                            )}
                                        />
                                    </article>
                                ))}
                            {view === "links" && (
                                <>
                                    {links.map((link) => {
                                        const file = data.documents.find(
                                            (file) => file.$id === link.fileId,
                                        );
                                        const name =
                                            file?.name || link.fileName;
                                        const status = linkStatus(link);
                                        return (
                                            <article
                                                key={link.id}
                                                className="p-3 sm:px-4"
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                                                        <Link2
                                                            className="size-4"
                                                            aria-hidden="true"
                                                        />
                                                    </span>
                                                    <div className="min-w-0 flex-1">
                                                        <h2
                                                            title={name}
                                                            className="truncate text-xs font-medium text-slate-800 sm:text-sm"
                                                        >
                                                            {name}
                                                        </h2>
                                                        <p className="text-[10px] text-slate-400">
                                                            Link{" "}
                                                            {link.id.slice(
                                                                0,
                                                                10,
                                                            )}
                                                        </p>
                                                    </div>
                                                    <SharingStatus
                                                        status={
                                                            !file &&
                                                            status === "active"
                                                                ? "unavailable"
                                                                : status
                                                        }
                                                    />
                                                </div>
                                                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:pl-[42px]">
                                                    <dl className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                                                        <div>
                                                            <dt className="sr-only">
                                                                Who has access
                                                            </dt>
                                                            <dd className="text-slate-500">
                                                                Password
                                                                protected
                                                            </dd>
                                                        </div>
                                                        <div className="sr-only">
                                                            <dt>Permission</dt>
                                                            <dd>
                                                                Download only
                                                            </dd>
                                                        </div>
                                                        <div className="flex items-baseline gap-1">
                                                            <dt className="text-slate-400">
                                                                Expires
                                                            </dt>
                                                            <dd className="text-slate-600">
                                                                {link.expiresAt
                                                                    ? sharingExpiry(
                                                                          link.expiresAt,
                                                                      )
                                                                    : "Unavailable"}
                                                            </dd>
                                                        </div>
                                                        <div className="flex items-baseline gap-1">
                                                            <dt
                                                                className="text-slate-400"
                                                                title="Successful unlocks, not completed transfers"
                                                            >
                                                                Sessions
                                                            </dt>
                                                            <dd className="font-medium tabular-nums text-slate-600">
                                                                {link.downloads}{" "}
                                                                /{" "}
                                                                {
                                                                    link.maxDownloads
                                                                }
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                    <div className="flex items-center gap-1">
                                                        {file && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setLinkFile(
                                                                        file,
                                                                    )
                                                                }
                                                                className="rounded-md px-2 py-1.5 text-[11px] text-teal-800 hover:bg-teal-50"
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
                                                                sharing.revokeLink(
                                                                    link,
                                                                )
                                                            }
                                                            aria-label={`Revoke link ${link.id.slice(0, 10)} for ${link.fileName}`}
                                                            className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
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
                                                </div>
                                            </article>
                                        );
                                    })}
                                </>
                            )}
                        </div>
                    )}
                    {count > 0 && (
                        <details className="text-[11px] text-slate-500">
                            <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md py-1 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
                                <Info className="size-3.5" aria-hidden="true" />
                                About access & activity
                            </summary>
                            <p className="mt-1 max-w-3xl leading-5">
                                {view === "links"
                                    ? "Anyone with the link and password can download. Sessions count successful unlocks, not completed transfers. Link URLs are only shown when created."
                                    : view === "folders"
                                      ? "Folder recipients can view and download current and new files you own, with no expiry. Direct file shares are independent. Download activity is not recorded for folder shares."
                                      : "Recipients can view and download. Expand people to check permissions and expiry. Folder access and direct file shares are independent. Download activity is not recorded for direct shares; protected-link activity is in Protected links."}
                            </p>
                        </details>
                    )}
                    {!count && (
                        <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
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
