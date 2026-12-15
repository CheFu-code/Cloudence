"use client";

import { useSectionFiles } from "@/hooks/use-section-files";
import TypeFileView from "./TypeFileView";
import { WorkspaceSkeleton } from "./WorkspaceSkeleton";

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
  const query = useSectionFiles({ type, searchText, folderId, offset });

  return (
    <div className="page-container">
      {query.error && <div role="alert" className="w-full rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
        {query.error} <button type="button" onClick={() => query.refresh().catch(() => undefined)} className="font-semibold underline">Retry</button>
      </div>}
      {!query.data && !query.error && (query.offline
        ? <p role="status" className="w-full rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">This view has not been saved in this tab yet. Connect to load it.</p>
        : <WorkspaceSkeleton />)}
      {query.data && (
        <TypeFileView
          type={type}
          files={query.data.documents}
          folders={query.data.folders}
          initialSort={sort}
          folderId={folderId}
          offset={offset}
          nextOffset={query.data.nextOffset}
        />
      )}
    </div>
  );
}
