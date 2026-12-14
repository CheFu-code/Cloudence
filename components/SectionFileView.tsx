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
      {!query.data && !query.error && <WorkspaceSkeleton />}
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
