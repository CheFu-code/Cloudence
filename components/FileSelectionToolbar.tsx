"use client";

import { useState } from "react";
import {
    Copy,
    ChevronRight,
    Download,
    FileArchive,
    Folder,
    FolderInput,
    FolderOpen,
    FolderPlus,
    Loader2,
    MoreHorizontal,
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
import { Input } from "@/components/ui/input";
import { useZipDownload } from "@/hooks/use-zip-download";

export default function FileSelectionToolbar({
    selection,
}: {
    selection: ReturnType<typeof useFileSelection>;
}) {
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [newFolderOpen, setNewFolderOpen] = useState(false);
    const [movePickerOpen, setMovePickerOpen] = useState(false);
    const [folderName, setFolderName] = useState("");
    const count = selection.selected.length;
    const zip = useZipDownload();
    return (
        <>
            <div
                className="flex shrink-0 items-center gap-1"
                role="region"
                aria-label="Selected files"
                aria-busy={selection.busy || undefined}
            >
                <span
                    className="mr-2 text-xs font-medium text-slate-500"
                    role="status"
                >
                    {count} selected
                </span>
                <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            disabled={selection.busy || zip.preparing}
                            className="size-9 rounded-lg bg-transparent p-0 text-teal-800 shadow-none hover:bg-teal-50 focus-visible:ring-teal-600"
                            aria-label="Selected file actions"
                            title="Selected file actions"
                        >
                            {selection.busy || zip.preparing ? (
                                <Loader2 className="workspace-spinner size-4" />
                            ) : (
                                <MoreHorizontal
                                    className="size-5"
                                    aria-hidden="true"
                                />
                            )}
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
                        <DropdownMenuItem
                            className="sm:hidden"
                            onSelect={() => setMovePickerOpen(true)}
                        >
                            <FolderInput />
                            Move to
                            <ChevronRight className="ml-auto" />
                        </DropdownMenuItem>
                        <DropdownMenuSub>
                            <DropdownMenuSubTrigger className="hidden sm:flex">
                                <FolderInput />
                                Move to
                            </DropdownMenuSubTrigger>
                            <DropdownMenuPortal>
                                <DropdownMenuSubContent
                                    className="max-h-[min(320px,var(--radix-dropdown-menu-content-available-height))] w-52 max-w-[calc(100vw-24px)] overflow-y-auto"
                                    collisionPadding={12}
                                >
                                    <DropdownMenuLabel className="text-xs text-slate-500">
                                        Select folder
                                    </DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onSelect={() => {
                                            setFolderName("");
                                            setNewFolderOpen(true);
                                        }}
                                    >
                                        <FolderPlus />
                                        <span>New folder…</span>
                                    </DropdownMenuItem>
                                    {selection.destinations.length > 0 && (
                                        <DropdownMenuSeparator />
                                    )}
                                    {selection.destinations.map((folder) => (
                                        <DropdownMenuItem
                                            key={folder.id}
                                            onSelect={() => {
                                                selection.move(folder.id);
                                            }}
                                        >
                                            {folder.id ? (
                                                <Folder />
                                            ) : (
                                                <FolderOpen />
                                            )}
                                            <span className="truncate">
                                                {folder.name}
                                            </span>
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuSubContent>
                            </DropdownMenuPortal>
                        </DropdownMenuSub>
                        <DropdownMenuItem
                            onSelect={() => {
                                selection.download();
                            }}
                        >
                            <Download />
                            Download selected
                        </DropdownMenuItem>
                        <DropdownMenuItem disabled={zip.preparing || selection.busy} onSelect={() => zip.download({ fileIds: selection.selected })}>
                            <FileArchive />
                            Download as ZIP
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={() => {
                                selection.copyNames();
                            }}
                        >
                            <Copy />
                            Copy file names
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
                    data-ui-sound="close"
                    onClick={selection.clear}
                    disabled={selection.busy}
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg text-teal-800 hover:bg-teal-100"
                >
                    <X className="size-4" />
                </button>
            </div>
            <Dialog
                open={newFolderOpen || movePickerOpen}
                onOpenChange={(open) => {
                    if (!open) {
                        setNewFolderOpen(false);
                        setMovePickerOpen(false);
                    }
                }}
            >
                <DialogContent className="flex max-h-[calc(100dvh-48px)] w-[calc(100vw-24px)] max-w-sm flex-col rounded-xl">
                    {newFolderOpen ? (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                if (!folderName.trim() || selection.busy)
                                    return;
                                setNewFolderOpen(false);
                                setMovePickerOpen(false);
                                selection.createAndMove(folderName);
                            }}
                            className="space-y-4"
                        >
                            <DialogHeader>
                                <DialogTitle>Move to a new folder</DialogTitle>
                                <DialogDescription>
                                    Create a folder for {count} selected{" "}
                                    {count === 1 ? "file" : "files"}.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-2">
                                <label
                                    htmlFor="move-new-folder-name"
                                    className="text-sm font-medium text-slate-700"
                                >
                                    Folder name
                                </label>
                                <Input
                                    id="move-new-folder-name"
                                    value={folderName}
                                    onChange={(event) =>
                                        setFolderName(event.target.value)
                                    }
                                    placeholder="e.g. Project files"
                                    maxLength={80}
                                    required
                                    autoFocus
                                />
                            </div>
                            <DialogFooter className="gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setNewFolderOpen(false);
                                        setMovePickerOpen(false);
                                    }}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={
                                        !folderName.trim() || selection.busy
                                    }
                                    className="bg-teal-700 text-white hover:bg-teal-800"
                                >
                                    <FolderPlus className="size-4" />
                                    Create &amp; move
                                </Button>
                            </DialogFooter>
                        </form>
                    ) : (
                        <>
                            <DialogHeader className="shrink-0 text-left">
                                <DialogTitle>Move to</DialogTitle>
                                <DialogDescription>
                                    Choose a destination for {count} selected{" "}
                                    {count === 1 ? "file" : "files"}.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="min-h-0 space-y-1 overflow-y-auto overscroll-contain">
                                <Button
                                    variant="ghost"
                                    className="h-11 w-full justify-start gap-3 text-teal-700"
                                    onClick={() => {
                                        setFolderName("");
                                        setNewFolderOpen(true);
                                    }}
                                >
                                    <FolderPlus />
                                    New folder…
                                </Button>
                                {selection.destinations.map((folder) => (
                                    <Button
                                        key={folder.id}
                                        variant="ghost"
                                        className="h-11 w-full justify-start gap-3 text-slate-700"
                                        onClick={() => {
                                            setMovePickerOpen(false);
                                            selection.move(folder.id);
                                        }}
                                    >
                                        {folder.id ? (
                                            <Folder />
                                        ) : (
                                            <FolderOpen />
                                        )}
                                        <span className="truncate">
                                            {folder.name}
                                        </span>
                                    </Button>
                                ))}
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
            <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
                <DialogContent className="max-w-sm rounded-xl">
                    <DialogHeader>
                        <DialogTitle>
                            Delete {count} {count === 1 ? "file" : "files"}?
                        </DialogTitle>
                        <DialogDescription>
                            These files will be removed from your workspace.
                            Recovery depends on your plan.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2">
                        <Button
                            variant="outline"
                            onClick={() => setConfirmDelete(false)}
                        >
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
