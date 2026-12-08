"use client";

import { useWorkspaceQuery } from "@/hooks/use-workspace-query";
import { readWorkspaceFiles } from "@/lib/actions/workspace.actions";
import { isListing, unwrapWorkspace } from "@/lib/cache/workspace-resources";
import { getFileTypesParams } from "@/lib/utils";
import { useCallback } from "react";
import TypeFileView from "./TypeFileView";
import { useWorkspaceAccount } from "./WorkspaceCacheProvider";

export default function SectionFileView({
    type,
    searchText,
    sort,
    folderId,
    offset,
}: {
    type: string;
    searchText: string;
    sort: string;
    folderId?: string;
    offset: number;
}) {
    const account = useWorkspaceAccount();
    const key = JSON.stringify([
        "section",
        type,
        searchText,
        folderId || "root",
        offset,
    ]);
    const loader = useCallback(
        async () =>
            unwrapWorkspace(
                await readWorkspaceFiles(account, {
                    types: getFileTypesParams(type) as FileType[],
                    section: type,
                    searchText,
                    sort: "$createdAt-desc",
                    folderId,
                    offset,
                }),
            ),
        [account, type, searchText, folderId, offset],
    );
    const query = useWorkspaceQuery(key, loader, isListing);

    return (
        <div className="page-container">
            {query.data && (
                <TypeFileView
                    type={type}
                    files={query.data.documents}
                    folders={query.data.folders}
                    totalSize={query.data.documents.reduce(
                        (total, file) => total + file.size,
                        0,
                    )}
                    initialSort={sort}
                    folderId={folderId}
                    offset={offset}
                    nextOffset={query.data.nextOffset}
                />
            )}
        </div>
    );
}
