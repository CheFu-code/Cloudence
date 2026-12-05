"use client";

import Link from "next/link";
import {
  Folder,
  FolderPlus,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useFolders } from "@/hooks/use-folders";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { folderHref, visibleFolders } from "@/lib/folder-view";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import dynamic from "next/dynamic";

const FolderEditor = dynamic(() => import("./FolderEditor"), { ssr: false });

interface Props {
  section: string;
  folders: CloudenceFolder[];
  folderId?: string;
  offset: number;
  nextOffset?: number;
}

function folderCreatedDate(value: string) {
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export default function FolderBrowser({
  section,
  folders,
  folderId,
  offset,
  nextOffset,
}: Props) {
  const activeFolder = folders.find((folder) => folder.id === folderId);
  const editor = useFolders(section, folderId);
  const query = useSearchParams();
  const [folderQuery, setFolderQuery] = useState("");
  const [folderOrder, setFolderOrder] = useState("name-asc");
  const displayedFolders = useMemo(
    () => visibleFolders(folders, folderQuery, folderOrder),
    [folders, folderQuery, folderOrder],
  );
  const root = folderHref(section, query.toString());
  const location = (id: string, page = 0) =>
    folderHref(section, query.toString(), id, page);

  const folderActions = (folder: CloudenceFolder) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={editor.busy}
          aria-label={`Folder actions for ${folder.name}`}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <MoreVertical className="size-4" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => editor.begin(folder)}>
          <Pencil aria-hidden="true" />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => editor.begin(folder, true)}
          className="text-red focus:text-red"
        >
          <Trash2 aria-hidden="true" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <section className="w-full space-y-5" aria-label="Folders">
      <nav
        aria-label="Folder breadcrumb"
        className="flex min-w-0 items-center gap-2 text-sm text-slate-500"
      >
        <Link href="/dashboard" className="hover:text-teal-700 hover:underline">
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={root}
          prefetch={false}
          className="capitalize text-teal-700 hover:underline"
        >
          {section}
        </Link>
        {activeFolder && (
          <>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="truncate font-medium text-slate-700">
              {activeFolder.name}
            </span>
          </>
        )}
        {activeFolder && folderActions(activeFolder)}
      </nav>

      {!folderId && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:flex-row lg:items-center">
          <div className="relative min-w-0 flex-1">
            <Folder className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              aria-label="Search folders"
              placeholder="Search folders..."
              value={folderQuery}
              onChange={(event) => setFolderQuery(event.target.value)}
              className="h-10 w-full rounded-lg border border-transparent bg-slate-50 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-100"
            />
          </div>
          <select
            aria-label="Sort folders"
            value={folderOrder}
            onChange={(event) => setFolderOrder(event.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
          >
            <option value="name-asc">Folder name A–Z</option>
            <option value="name-desc">Folder name Z–A</option>
            <option value="newest">Newest folders</option>
          </select>
          <button
            type="button"
            disabled={editor.busy}
            onClick={editor.cleanup}
            title="Check up to 100 placements for deleted or inaccessible files"
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {editor.cleanupRemaining ? "Continue cleanup" : "Clean up folders"}
          </button>
          <button
            type="button"
            disabled={editor.busy}
            aria-label="Create new folder"
            onClick={() => editor.begin()}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
          >
            <FolderPlus className="size-4" aria-hidden="true" />
            New folder
          </button>
        </div>
      )}

      {editor.editing && <FolderEditor editor={editor} section={section} />}

      {!folderId && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900">Folders</h2>
            <span className="text-sm text-slate-500">
              {folders.length} {folders.length === 1 ? "folder" : "folders"}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {displayedFolders.map((folder) => (
              <article
                key={folder.id}
                className="flex min-h-36 flex-col rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-teal-200 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={location(folder.id)}
                    prefetch={false}
                    className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 transition hover:bg-teal-100"
                    aria-label={`Open folder ${folder.name}`}
                  >
                    <Folder className="size-4" aria-hidden="true" />
                  </Link>
                  {folderActions(folder)}
                </div>
                <Link
                  href={location(folder.id)}
                  prefetch={false}
                  className="mt-2 truncate text-sm font-semibold text-slate-800 hover:text-teal-700"
                  aria-label={`Open folder ${folder.name}`}
                >
                  {folder.name}
                </Link>
                <div className="mt-auto border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500">
                    Created {folderCreatedDate(folder.createdAt)}
                  </p>
                </div>
              </article>
            ))}
            <button
              type="button"
              disabled={editor.busy}
              onClick={() => editor.begin()}
              className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 px-4 text-sm font-medium text-teal-700 transition hover:border-teal-500 hover:bg-teal-50/70 disabled:opacity-50"
            >
              <span className="flex size-8 items-center justify-center rounded-full bg-white text-teal-700">
                <Plus className="size-4" aria-hidden="true" />
              </span>
              Create new folder
            </button>
          </div>
          {folderQuery.trim() && displayedFolders.length === 0 && (
            <p className="text-sm text-slate-500">No matching folders.</p>
          )}
        </div>
      )}

      {folderId && (offset > 0 || nextOffset !== undefined) && (
        <nav
          aria-label="Folder pages"
          className="flex items-center justify-between gap-3 text-sm text-teal-700"
        >
          {offset > 0 ? (
            <Link
              href={location(folderId, Math.max(0, offset - 100))}
              prefetch={false}
            >
              Previous files
            </Link>
          ) : (
            <span />
          )}
          {nextOffset !== undefined && (
            <Link href={location(folderId, nextOffset)} prefetch={false}>
              More files
            </Link>
          )}
        </nav>
      )}
    </section>
  );
}
