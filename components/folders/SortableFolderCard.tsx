"use client";

import { Folder, GripVertical } from "lucide-react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { ReactNode, SyntheticEvent } from "react";
import { cn } from "@/lib/utils";
import { WorkspaceLink } from "../WorkspaceLink";

const date = (value: string) => new Intl.DateTimeFormat("en-ZA", {
  day: "numeric", month: "short", year: "numeric",
}).format(new Date(value));

export default function SortableFolderCard({ folder, href, actions, disabled }: {
  folder: CloudenceFolder; href: string; actions: ReactNode; disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: folder.id, disabled });
  const activate = (event: SyntheticEvent, input: "mouse" | "touch") => {
    // The actions menu must not activate a drag. The rest of the card can.
    const target = event.target as Element;
    if (target.closest("button") && !target.closest("[data-folder-drag-handle]")) return;
    const listener = input === "mouse" ? listeners?.onMouseDown : listeners?.onTouchStart;
    if (listener) listener(event);
  };
  return (
    <article
      ref={setNodeRef}
      data-folder-card={folder.id}
      style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 20 : undefined }}
      onMouseDown={(event) => activate(event, "mouse")}
      onTouchStart={(event) => activate(event, "touch")}
      onKeyDown={(event) => { if (listeners?.onKeyDown) listeners.onKeyDown(event); }}
      onDragStart={(event) => event.preventDefault()}
      className={cn(
        "group relative isolate flex min-h-24 flex-col rounded-lg border border-slate-200 bg-white p-2.5 transition-colors hover:border-teal-200 hover:shadow-sm",
        isDragging && "border-teal-500 opacity-70 shadow-lg ring-2 ring-teal-100",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-teal-50 text-teal-700 transition group-hover:bg-teal-100">
          <Folder className="size-4" aria-hidden="true" />
        </span>
        <div className="relative z-10 flex items-center gap-0.5">
          <button
            ref={setActivatorNodeRef}
            {...attributes}
            data-folder-drag-handle
            type="button"
            disabled={disabled}
            aria-label={`Reorder folder ${folder.name}`}
            title="Drag to reorder. Use Space and arrow keys with a keyboard."
            className="flex size-7 touch-none items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 enabled:cursor-grab disabled:opacity-30 active:enabled:cursor-grabbing"
          >
            <GripVertical className="size-4" aria-hidden="true" />
          </button>
          {actions}
        </div>
      </div>
      <WorkspaceLink href={href} draggable={false}
        className="mt-1.5 truncate text-sm font-semibold text-slate-800 after:absolute after:inset-0 after:rounded-lg group-hover:text-teal-700 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-teal-600 focus-visible:after:ring-offset-2"
        aria-label={`Open folder ${folder.name}`}>
        {folder.name}
      </WorkspaceLink>
      <div className="mt-auto border-t border-slate-100 pt-1.5">
        <p className="text-[11px] text-slate-500">Created {date(folder.createdAt)}</p>
      </div>
    </article>
  );
}
