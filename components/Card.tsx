import type { ReactNode } from "react";
import Thumbnail from "@/components/Thumbnail";
import { convertFileSize, cn } from "@/lib/utils";
import FormattedDateTime from "@/components/FormattedDateTime";

interface CardProps {
  file: CloudenceFile;
  folders?: CloudenceFolder[];
  selection?: ReactNode;
  actions?: ReactNode;
}

export default function Card({ file, folders, selection, actions }: CardProps) {
  const folderName = folders?.find(
    (folder) => folder.id === file.folderId,
  )?.name;
  const location = folderName || (file.isOwner ? "You" : file.owner.fullName);
  // Layout comes from the parent's data-view. A view switch keeps every preview,
  // selection and menu mounted and does not re-render all the cards.
  return (
    <article
      aria-busy={file.pending || undefined}
      data-file-id={file.$id}
      className="workspace-file group"
    >
      <div className="workspace-file-controls">
        {selection}
        <span className="workspace-file-format">
          {file.pending ? "Saving…" : file.extension || file.type}
        </span>
        <div className="workspace-file-actions">{actions}</div>
      </div>
      <a
        href={file.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${file.name}`}
        className="workspace-file-main rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <Thumbnail
          type={file.type}
          extension={file.extension}
          url={file.url}
          className="workspace-file-thumbnail"
          imageClassName="workspace-file-icon"
        />
        <div className="min-w-0 flex-1">
          <p
            title={file.name}
            className="workspace-file-name text-slate-800 group-hover:text-teal-800"
          >
            {file.name}
          </p>
          <p className="workspace-file-size">
            {file.pending ? "Saving…" : convertFileSize(file.size)}
          </p>
        </div>
      </a>
      <div className="workspace-file-meta">
        <FormattedDateTime
          date={file.$createdAt}
          className="workspace-file-date"
        />
        <span
          title={location}
          className={cn(
            "workspace-file-location",
            !folderName && file.isOwner && "workspace-file-own",
          )}
        >
          {location}
        </span>
        <span className="workspace-file-meta-size">
          {file.pending ? "Saving…" : convertFileSize(file.size)}
        </span>
      </div>
    </article>
  );
}
