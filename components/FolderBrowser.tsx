"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFolders } from "@/hooks/use-folders";
import { folderHref, visibleFolders } from "@/lib/folder-view";
import { Folder, MoreVertical, Pencil, Plus, Trash2, Pin, PinOff, FileArchive, Loader2, Palette, Share2 } from "lucide-react";
import { folderColor } from "@/lib/folder-colors";
import { useBookmarks } from "./BookmarkProvider";
import { useZipDownload } from "@/hooks/use-zip-download";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import type { FileDropTargets } from "@/hooks/use-file-drag-drop";

const FolderEditor = dynamic(() => import("./FolderEditor"), { ssr: false });
const FolderColorPicker = dynamic(() => import("./folders/FolderColorPicker"), { ssr: false });
const FolderSharingEditor = dynamic(() => import("./folders/FolderSharingEditor"), { ssr: false });

interface Props {
  section: string;
  folders: CloudenceFolder[];
  folderId?: string;
  offset: number;
  nextOffset?: number;
  fileDrop?: FileDropTargets;
}

export default function FolderBrowser({
  section,
  folders,
  folderId,
  offset,
  nextOffset,
  fileDrop,
}: Props) {
  const activeFolder = folders.find((folder) => folder.id === folderId);
  const bookmarks = useBookmarks();
  const zip = useZipDownload();
  const editor = useFolders(section, folderId);
  const query = useSearchParams();
  const [folderQuery, setFolderQuery] = useState("");
  const [folderOrder, setFolderOrder] = useState("name-asc");
  const [sharing, setSharing] = useState<CloudenceFolder | null>(null);
  const displayedFolders = useMemo(
    () => visibleFolders(folders, folderQuery, folderOrder).sort((a, b) => Number(bookmarks.data?.pinned.includes(b.id) || false) - Number(bookmarks.data?.pinned.includes(a.id) || false)),
    [folders, folderQuery, folderOrder, bookmarks.data?.pinned],
  );
  const root = folderHref(section, query.toString());
  const location = (id: string, page = 0) =>
    folderHref(section, query.toString(), id, page);

  const folderActions = (folder: CloudenceFolder) => (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={editor.busy || folder.pending}
          aria-label={`Folder actions for ${folder.name}`}
          className="flex size-7 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <MoreVertical className="size-4" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={zip.preparing || folder.pending} onSelect={() => zip.download({ folderId: folder.id })}>
          {zip.preparing ? <Loader2 className="workspace-spinner" aria-hidden="true" /> : <FileArchive aria-hidden="true" />}
          Download folder as ZIP
        </DropdownMenuItem>
        <DropdownMenuItem data-ui-sound={bookmarks.data?.pinned.includes(folder.id) ? "unstar" : "star"} disabled={!bookmarks.data || bookmarks.pending.has(`pinned:${folder.id}`)} onSelect={() => bookmarks.toggle("pinned", folder)}>
          {bookmarks.data?.pinned.includes(folder.id) ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
          {bookmarks.data?.pinned.includes(folder.id) ? "Unpin folder" : "Pin folder"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => editor.begin(folder)}>
          <Pencil aria-hidden="true" />
          Rename
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => editor.setColoring(folder)}>
          <Palette aria-hidden="true" />
          Change color
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setSharing(folder)}>
          <Share2 aria-hidden="true" />Share folder
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => editor.begin(folder, true)}
          className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
        >
          <Trash2 aria-hidden="true" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <section
      className="w-full space-y-3 rounded-xl border border-slate-200/80 bg-white/50 p-3"
      aria-label="Folders"
    >
      <div className="flex items-center justify-between gap-2">
        <nav
          aria-label="Folder breadcrumb"
          className="mr-auto flex min-w-0 items-center gap-2 text-xs text-slate-500"
        >
          <Link
            href="/dashboard"
            prefetch={false}
            className="hover:text-teal-700 hover:underline"
          >
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link
            href={root}
            {...fileDrop?.getDropProps("")}
            data-folder-drop-id=""
            data-folder-drop-name={section}
            data-folder-drop-section={section}
            prefetch={false}
            className="capitalize text-teal-700 hover:underline"
          >
            {section}
          </Link>
          {activeFolder && (
            <>
              <span aria-hidden="true">/</span>
              <span
                aria-current="page"
                className="truncate font-medium text-slate-700"
              >
                {activeFolder.name}
              </span>
            </>
          )}
          {activeFolder && folderActions(activeFolder)}
        </nav>
        {!folderId && (
          <button
            type="button"
            aria-label="Create new folder"
            disabled={editor.busy}
            onClick={() => editor.begin()}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-teal-800 hover:border-teal-300 hover:bg-teal-50 disabled:opacity-50"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>New folder</span>
          </button>
        )}
        {!folderId && folders.length > 0 && (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Folder tools"
                disabled={editor.busy}
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <MoreVertical className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => editor.cleanup()}>
                Clean up folders
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {editor.editing && <FolderEditor editor={editor} section={section} />}
      {editor.coloring && <FolderColorPicker folder={editor.coloring} onClose={() => editor.setColoring(null)} onSelect={color => editor.setColor(editor.coloring!, color)} />}
      {sharing && <FolderSharingEditor folder={sharing} onClose={() => setSharing(null)} />}

      {!folderId && folders.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <h2 className="mr-auto hidden text-xs font-medium text-slate-500 sm:block">
              Folders{" "}
              <span className="ml-1 rounded bg-slate-200/60 px-1.5 py-0.5 text-[10px]">
                {folders.length}
              </span>
            </h2>
            <input
              aria-label="Search folders"
              placeholder="Find a folder..."
              value={folderQuery}
              onChange={(event) => setFolderQuery(event.target.value)}
              className="h-8 min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs sm:w-28 sm:flex-none"
            />
            <select
              aria-label="Sort folders"
              value={folderOrder}
              onChange={(event) => setFolderOrder(event.target.value)}
              className="h-8 max-w-28 rounded-md border border-slate-200 bg-white px-2 text-xs"
            >
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
              <option value="newest">Newest</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,14rem)]">
            {displayedFolders.map((folder) => (
              <article
                key={folder.id}
                {...fileDrop?.getDropProps(folder.id, folder.pending)}
                data-folder-drop-id={folder.id}
                data-folder-drop-name={folder.name}
                data-folder-drop-section={section}
                data-folder-drop-disabled={folder.pending || undefined}
                aria-busy={folder.pending || undefined}
                style={folder.color ? { borderColor: `${folderColor(folder.color)}55`, backgroundColor: `${folderColor(folder.color)}08` } : undefined}
                className="workspace-folder group relative isolate flex min-h-12 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 hover:border-teal-200 hover:bg-teal-50/60"
              >
                <Folder
                  className="size-4 shrink-0 fill-teal-50 text-teal-700"
                  style={{ color: folderColor(folder.color), fill: `${folderColor(folder.color)}22` }}
                  aria-hidden="true"
                />
                <Link
                  href={folder.pending ? root : location(folder.id)}
                  aria-disabled={folder.pending || undefined}
                  tabIndex={folder.pending ? -1 : undefined}
                  onClick={(event) => {
                    if (folder.pending) event.preventDefault();
                  }}
                  prefetch={false}
                  className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700 after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-teal-600 focus-visible:after:ring-offset-2 group-hover:text-teal-700"
                  aria-label={`Open folder ${folder.name}`}
                >
                  {folder.name}
                </Link>
                {Boolean(folder.sharedWith?.length) && <Share2 className="size-3 shrink-0 text-teal-600" aria-label="Shared folder" />}
                {bookmarks.data?.pinned.includes(folder.id) && (
                  <button
                    type="button"
                    aria-label={`Unpin folder ${folder.name}`}
                    title="Unpin folder"
                    data-ui-sound="unstar"
                    disabled={editor.busy || folder.pending || bookmarks.pending.has(`pinned:${folder.id}`)}
                    onClick={() => bookmarks.toggle("pinned", folder)}
                    className="relative z-10 flex size-9 shrink-0 items-center justify-center rounded-lg text-teal-600 hover:bg-teal-50 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:pointer-events-none disabled:opacity-50 sm:size-7"
                  >
                    <Pin className="size-3.5" style={{ color: folderColor(folder.color), fill: `${folderColor(folder.color)}22` }} aria-hidden="true" />
                  </button>
                )}
                <div className="relative z-10 shrink-0">
                  {folderActions(folder)}
                </div>
              </article>
            ))}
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
