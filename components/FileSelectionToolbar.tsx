"use client";

import { useState } from "react";
import {
  CheckSquare,
  ChevronDown,
  Copy,
  Download,
  Folder,
  FolderInput,
  FolderOpen,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { useFileSelection } from "@/hooks/use-file-selection";

export default function FileSelectionToolbar({
  selection,
}: {
  selection: ReturnType<typeof useFileSelection>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const count = selection.selected.length;
  return (
    <>
      <div
        className="selection-toolbar mb-3 flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-2"
        role="region"
        aria-label="Selected files"
        aria-busy={selection.busy || undefined}
      >
        <span
          className="mr-auto pl-2 text-xs font-medium text-teal-900"
          role="status"
        >
          {count} selected
        </span>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              size="sm"
              disabled={selection.busy}
              className="h-9 gap-2 bg-teal-700 px-3 text-xs text-white hover:bg-teal-800"
              aria-label="Selected file actions"
            >
              {selection.busy ? (
                <Loader2 className="workspace-spinner size-4" />
              ) : null}
              Actions <ChevronDown className="size-3.5" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-56 max-w-[calc(100vw-24px)]"
          >
            <DropdownMenuLabel className="text-xs text-slate-500">
              {count} {count === 1 ? "file" : "files"} selected
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger disabled={!selection.destinations.length}>
                <FolderInput />
                Move to folder
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent
                  className="max-h-[min(320px,var(--radix-dropdown-menu-content-available-height))] w-52 max-w-[calc(100vw-24px)] overflow-y-auto"
                  collisionPadding={12}
                >
                  <DropdownMenuLabel className="text-xs text-slate-500">
                    Choose a destination
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {selection.destinations.map((folder) => (
                    <DropdownMenuItem
                      key={folder.id}
                      onSelect={() => { selection.move(folder.id); }}
                    >
                      {folder.id ? <Folder /> : <FolderOpen />}
                      <span className="truncate">{folder.name}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
            <DropdownMenuItem onSelect={() => { selection.download(); }}>
              <Download />
              Download selected
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => { selection.copyNames(); }}>
              <Copy />
              Copy file names
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={selection.selectPage}>
              <CheckSquare />
              Select all on page
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={selection.clear}>
              <X />
              Clear selection
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={!selection.canDelete}
              onSelect={() => setConfirmDelete(true)}
              className="text-rose-600 focus:bg-rose-50 focus:text-rose-700"
            >
              <Trash2 />
              Delete selected
            </DropdownMenuItem>
            {!selection.canDelete && (
              <p className="px-2 py-1 text-xs text-slate-500">
                Only files you own can be deleted.
              </p>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          type="button"
          aria-label="Clear selection"
          onClick={selection.clear}
          disabled={selection.busy}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-teal-800 hover:bg-teal-100"
        >
          <X className="size-4" />
        </button>
      </div>
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="max-w-sm rounded-xl">
          <DialogHeader>
            <DialogTitle>
              Delete {count} {count === 1 ? "file" : "files"}?
            </DialogTitle>
            <DialogDescription>
              These files will be removed from your workspace. Recovery depends
              on your plan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button
              disabled={selection.busy || !selection.canDelete}
              className="gap-2 bg-rose-600 text-white hover:bg-rose-700"
              onClick={() => {
                setConfirmDelete(false);
                selection.remove();
              }}
            >
              <Trash2 className="size-4" />
              Delete selected
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
