"use client";

import { useWorkspaceQuery } from "@/hooks/use-workspace-query";
import { readStarredFiles } from "@/lib/cache/workspace-reads";
import { isListing, unwrapWorkspace } from "@/lib/cache/workspace-resources";
import {
    transition as motionTransition,
    spring,
    useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { Star } from "lucide-react";
import { WorkspaceLink } from "./WorkspaceLink";
import { useSearchParams } from "next/navigation";
import { useCallback, useRef } from "react";
import { useBookmarks } from "./BookmarkProvider";
import Card from "./Card";
import LazyFileActions from "./LazyFileActions";
import PresenceSurface, {
    focusAdjacentPresenceItem,
    PresenceGroup,
} from "./PresenceSurface";
import { useWorkspaceAccount } from "./WorkspaceCacheProvider";
import { WorkspaceSkeleton } from "./WorkspaceSkeleton";

export default function StarredFilesView() {
    const account = useWorkspaceAccount();
    const search = useSearchParams();
    const input = Number(search.get("offset") || 0);
    const offset =
        Number.isSafeInteger(input) && input >= 0 && input <= 500 ? input : 0;
    const loader = useCallback(
        async () => unwrapWorkspace(await readStarredFiles(account, offset)),
        [account, offset],
    );
    const query = useWorkspaceQuery(`starred:${offset}`, loader, isListing);
    const bookmarks = useBookmarks();
    const files =
        query.data?.documents.filter(
            (file) =>
                !bookmarks.data || bookmarks.data.starred.includes(file.$id),
        ) || [];
    const filesHeading = useRef<HTMLHeadingElement>(null);
    const reflow = useTempoTransition(spring.reflow);
    const fade = useTempoTransition(motionTransition.fade);
    const focusLeavingItem = useCallback(
        (element: HTMLDivElement) =>
            focusAdjacentPresenceItem(element, filesHeading.current),
        [],
    );
    return (
        <div className="page-container">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1
                        ref={filesHeading}
                        data-files-heading
                        tabIndex={-1}
                        className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-teal-600 sm:text-2xl"
                    >
                        Starred files
                    </h1>
                    <p className="mt-1 text-xs text-slate-500">
                        Your important files, one click away.
                    </p>
                </div>
            </div>
            {(query.error || bookmarks.error) && (
                <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
                >
                    {query.error || bookmarks.error}{" "}
                    <button
                        type="button"
                        onClick={() => {
                            query.refresh().catch(() => undefined);
                            bookmarks.retry();
                        }}
                        className="font-semibold underline"
                    >
                        Retry
                    </button>
                </div>
            )}
            {!query.data && !query.error && <WorkspaceSkeleton />}
            {query.data && (
                <>
                    <div
                        data-view="grid"
                        className="workspace-files grid w-full grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5"
                    >
                        <PresenceGroup mode="popLayout" initial={false}>
                            {files.map((file) => (
                                <PresenceSurface
                                    key={file.$id}
                                    layout="position"
                                    transition={reflow}
                                    exit={{
                                        opacity: 0,
                                        scale: 0.96,
                                        transition: fade,
                                    }}
                                    onExitStart={focusLeavingItem}
                                >
                                    <Card
                                        file={file}
                                        actions={
                                            <LazyFileActions file={file} />
                                        }
                                    />
                                </PresenceSurface>
                            ))}
                        </PresenceGroup>
                    </div>
                    {files.length === 0 && (
                        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 bg-white/50 px-4 py-12 text-center">
                            <Star
                                className="mb-1 size-8 text-amber-400"
                                aria-hidden="true"
                            />
                            <h2 className="text-sm font-medium text-slate-800">
                                {offset
                                    ? "No starred files on this page"
                                    : "Keep your favourites close"}
                            </h2>
                            <p className="max-w-sm text-xs leading-5 text-slate-500">
                                Use the star on a file card or choose Star file
                                from its menu. Only you can see your stars.
                            </p>
                        </div>
                    )}
                    {(offset > 0 || query.data.nextOffset !== undefined) && (
                        <nav
                            aria-label="Starred file pages"
                            className="flex justify-between text-sm text-teal-700"
                        >
                            {offset > 0 ? (
                                <WorkspaceLink
                                    href={`/starred?offset=${Math.max(0, offset - 100)}`}
                                >
                                    Previous
                                </WorkspaceLink>
                            ) : (
                                <span />
                            )}
                            {query.data.nextOffset !== undefined && (
                                <WorkspaceLink
                                    href={`/starred?offset=${query.data.nextOffset}`}
                                >
                                    More starred files
                                </WorkspaceLink>
                            )}
                        </nav>
                    )}
                </>
            )}
        </div>
    );
}
