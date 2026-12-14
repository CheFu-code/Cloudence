"use client";

import { SharedAccessEmptyState } from "@/components/shared-access/SharedAccessEmptyState";
import { SharedAccessFileList } from "@/components/shared-access/SharedAccessFileList";
import { SharedAccessToolbar } from "@/components/shared-access/SharedAccessToolbar";
import { useSharedAccess } from "@/hooks/use-shared-access";

export default function SharedAccessList({
    files: initialFiles,
}: {
    files: CloudenceFile[];
}) {
    const {
        files,
        query,
        setQuery,
        filtered,
        collaborators,
        showLimitNotice,
    } = useSharedAccess(initialFiles);

    return (
        <section className="flex w-full flex-col gap-3">
            <SharedAccessToolbar
                fileCount={files.length}
                collaboratorCount={collaborators}
                query={query}
                onQueryChange={setQuery}
            />
            {filtered.length ? (
                <SharedAccessFileList files={filtered} />
            ) : (
                <SharedAccessEmptyState query={query} />
            )}
            {showLimitNotice && (
                <p className="text-xs text-slate-500">
                    Showing the first 100 workspace files. Search your files to
                    locate additional items.
                </p>
            )}
        </section>
    );
}
