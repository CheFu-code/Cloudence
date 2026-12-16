"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import SectionFileView from "./SectionFileView";
import CachedDashboard from "./CachedDashboard";
import StarredFilesView from "./StarredFilesView";
import SharedWithMeView from "./SharedWithMeView";
import SharedByMeView from "./SharedByMeView";
import PinnedFoldersView from "./PinnedFoldersView";

// These cached views must also be available for first-time offline navigation.

export default function WorkspaceContent({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const query = useSearchParams();
  let content = children;
  switch (pathname) {
    case "/dashboard":
      content = <CachedDashboard />;
      break;
    case "/starred":
      content = <StarredFilesView />;
      break;
    case "/pinned-folders":
      content = <PinnedFoldersView />;
      break;
    case "/shared-with-me":
      content = <SharedWithMeView key={query.get("folder") || "root"} />;
      break;
    case "/shared-by-me":
      content = <SharedByMeView key={query.get("view") || "files"} />;
      break;
  }
  const type = pathname.slice(1);
  if (["documents", "images", "media", "others"].includes(type)) {
    const offset = Number(query.get("offset") || 0);
    content = (
      <SectionFileView
        type={type}
        searchText={query.get("query") || ""}
        sort={query.get("sort") || "$createdAt-desc"}
        folderId={query.get("folder") || undefined}
        offset={Number.isSafeInteger(offset) && offset >= 0 ? offset : 0}
      />
    );
  }
  return (
    <div key={pathname} className="workspace-page w-full">
      {content}
    </div>
  );
}
