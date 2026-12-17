import type { ReactNode, HTMLAttributes } from "react";
import Thumbnail from "@/components/Thumbnail";
import { convertFileSize } from "@/lib/utils";
import FormattedDateTime from "@/components/FormattedDateTime";
import FileStarButton from "@/components/FileStarButton";
import { FilePreviewLink } from "@/components/FilePreviewLink";

interface CardProps {
  file: CloudenceFile;
  selection?: ReactNode;
  actions?: ReactNode;
  drag?: Pick<HTMLAttributes<HTMLElement>, "draggable" | "onDragStart" | "onDragEnd">;
}

export default function Card({ file, selection, actions, drag }: CardProps) {
  // Layout comes from the parent's data-view. A view switch keeps every preview,
  // selection and menu mounted and does not re-render all the cards.
  return (
    <article
      {...drag}
      aria-busy={file.pending || undefined}
      data-file-id={file.$id}
      className="workspace-file group"
    >
      <div className="workspace-file-controls">
        {selection}
        <span className="workspace-file-format">
          {file.pending ? "Saving…" : file.extension || file.type}
        </span>
        <div className="workspace-file-actions flex items-center"><FileStarButton file={file} />{actions}</div>
      </div>
      <FilePreviewLink
        file={file}
        aria-label={`Open ${file.name}`}
        className="workspace-file-main rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <Thumbnail
          type={file.type}
          extension={file.extension}
          url={file.url}
          previewName={file.pending ? undefined : file.name}
          previewVersion={file.$updatedAt}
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
      </FilePreviewLink>
      <div className="workspace-file-meta">
        <FormattedDateTime
          date={file.$createdAt}
          className="workspace-file-date"
        />
        <span className="workspace-file-meta-size">
          {file.pending ? "Saving…" : convertFileSize(file.size)}
        </span>
      </div>
    </article>
  );
}
