"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { FileMenuPoint } from "@/hooks/use-file-context-menu";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import Image from "next/image";
import { actionsDropdownItems } from "@/constants";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FileDetails, ShareInput } from "@/components/ActionsModalContent";
import { useFileActions } from "@/hooks/use-file-actions";
import { localDateTime } from "@/lib/file-input";
import FileLibraryManager from "@/components/FileLibraryManager";
import { useWorkspaceFeatures } from "@/components/WorkspacePlanProvider";
import {
    Download,
    FolderInput,
    History,
    Info,
    Link2,
    MoreHorizontal,
    Pencil,
    Share2,
    Star,
    Trash2,
    type LucideIcon,
} from "lucide-react";
import { moveDestinations, NO_MOVE_DESTINATION } from "@/lib/folder-view";
import { useBookmarks } from "./BookmarkProvider";

const actionIcons: Record<string, LucideIcon> = {
    rename: Pencil,
    details: Info,
    share: Share2,
    download: Download,
    delete: Trash2,
    versions: History,
    "protected-links": Link2,
    move: FolderInput,
};

const ActionDropdown = ({
    file,
    folders,
    initialOpen = false,
    contextRequest,
    onActionComplete,
}: {
    file: CloudenceFile;
    folders?: CloudenceFolder[];
    initialOpen?: boolean;
    contextRequest?: FileMenuPoint;
    onActionComplete?: () => void;
}) => {
    const [contextPoint, setContextPoint] = useState(contextRequest);
    const moreButton = useRef<HTMLButtonElement>(null);
    const features = useWorkspaceFeatures();
    const bookmarks = useBookmarks();
    const starred = bookmarks.data?.starred.includes(file.$id) || false;
    const {
        isModalOpen,
        setIsModalOpen,
        isDropdownOpen,
        setIsDropdownOpen,
        action,
        setAction,
        name,
        setName,
        isLoading,
        setEmails,
        expiry,
        setExpiry,
        emailError,
        expiryError,
        canShare,
        canMove,
        folderId,
        setFolderId,
        closeAllModals,
        handleAction,
        handleRemoveUser,
        handleDownload,
    } = useFileActions(file, initialOpen, onActionComplete);
    useEffect(() => {
        if (contextRequest) {
            setContextPoint(contextRequest);
            setIsDropdownOpen(true);
        }
    }, [contextRequest, setIsDropdownOpen]);
    const destinations = moveDestinations(folders || [], [file]);
    const trigger = (
        <DropdownMenuTrigger
            ref={contextPoint ? undefined : moreButton}
            style={contextPoint ? { position: "fixed", left: contextPoint.x, top: contextPoint.y, width: 0, height: 0, opacity: 0, pointerEvents: "none" } : undefined}
            tabIndex={contextPoint ? -1 : undefined}
            aria-hidden={contextPoint ? true : undefined}
            disabled={isLoading || file.pending}
            className="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600"
            aria-label={`Actions for ${file.name}`}
        >
            <MoreHorizontal className="size-4 text-slate-400" aria-hidden="true" />
        </DropdownMenuTrigger>
    );

    const renderDialogContent = () => {
        if (
            !action ||
            (action.value === "versions" && !features.versionHistory) ||
            (action.value === "protected-links" && !features.protectedLinks)
        )
            return null;

        const { value, label } = action;

        return (
            <DialogContent className="shad-dialog button max-h-[85vh] overflow-y-auto">
                <DialogHeader className="flex flex-col gap-3">
                    <DialogTitle className="text-center text-light-100">
                        {label}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                        File action dialog for {file.name}
                    </DialogDescription>
                    {value === "rename" && (
                        <Input
                            type="text"
                            aria-label="File name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                        />
                    )}
                    {value === "details" && <FileDetails file={file} />}
                    {value === "move" && (
                        <label className="flex flex-col gap-2 text-sm">
                            Destination
                            <select
                                aria-label="Move file to"
                                className="h-10 rounded-lg border px-3"
                                value={folderId}
                                onChange={(event) =>
                                    setFolderId(event.target.value)
                                }
                                disabled={isLoading}
                            >
                                <option value={NO_MOVE_DESTINATION} disabled>
                                    Select folder
                                </option>
                                {destinations.map((folder) => (
                                    <option key={folder.id} value={folder.id}>
                                        {folder.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}
                    {value === "share" && (
                        <ShareInput
                            file={file}
                            onInputChange={setEmails}
                            onRemove={handleRemoveUser}
                            disabled={isLoading}
                            emailError={emailError}
                            expiry={expiry}
                            onExpiryChange={setExpiry}
                            expiryError={expiryError}
                        />
                    )}
                    {value === "delete" && (
                        <p className="delete-confirmation">
                            Are you sure you want to delete{` `}
                            <span className="delete-file-name">
                                {file.name}
                            </span>
                            ?
                        </p>
                    )}
                </DialogHeader>
                {((value === "versions" && features.versionHistory) ||
                    (value === "protected-links" &&
                        features.protectedLinks)) && (
                    <FileLibraryManager
                        file={file}
                        mode={value === "versions" ? "versions" : "links"}
                    />
                )}
                {["rename", "delete", "share", "move"].includes(value) && (
                    <DialogFooter className="flex flex-col gap-3 md:flex-row">
                        <Button
                            disabled={isLoading}
                            onClick={closeAllModals}
                            className="modal-cancel-button"
                        >
                            Cancel
                        </Button>
                        <Button
                            disabled={
                                isLoading ||
                                (value === "share" && !canShare) ||
                                (value === "rename" && !name.trim()) ||
                                (value === "move" && !canMove)
                            }
                            onClick={handleAction}
                            className={
                                value === "delete"
                                    ? "modal-delete-button"
                                    : "modal-submit-button"
                            }
                        >
                            {value === "delete" && (
                                <Trash2 className="size-4" aria-hidden="true" />
                            )}
                            <p className="capitalize">{value}</p>
                            {isLoading && (
                                <Image
                                    src="/assets/icons/loader.svg"
                                    alt="loader"
                                    width={24}
                                    height={24}
                                    className="workspace-spinner"
                                />
                            )}
                        </Button>
                    </DialogFooter>
                )}
            </DialogContent>
        );
    };

    return (
        <Dialog
            open={isModalOpen}
            onOpenChange={(open) => {
                setIsModalOpen(open);
                if (!open) closeAllModals();
            }}
        >
            <DropdownMenu
                modal={false}
                open={isDropdownOpen}
                onOpenChange={setIsDropdownOpen}
            >
                {contextPoint && (
                    <button ref={moreButton} type="button" aria-label={`Actions for ${file.name}`} aria-haspopup="menu" aria-expanded={isDropdownOpen}
                        disabled={isLoading || file.pending}
                        onClick={() => { setContextPoint(undefined); setIsDropdownOpen(!isDropdownOpen); }}
                        className="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600">
                        <MoreHorizontal className="size-4 text-slate-400" aria-hidden="true" />
                    </button>
                )}
                {/* Portal the cursor anchor outside cards with paint containment or transforms. */}
                {contextPoint ? createPortal(trigger, document.body) : trigger}
                <DropdownMenuContent
                    align={contextPoint ? "start" : "center"}
                    collisionPadding={8}
                    className="max-h-[var(--radix-dropdown-menu-content-available-height)] overflow-y-auto"
                    onCloseAutoFocus={event => {
                        if (contextPoint) {
                            event.preventDefault();
                            if (!isModalOpen) moreButton.current?.focus();
                        }
                    }}
                >
                    <DropdownMenuLabel className="max-w-[200px] truncate">
                        {file.name}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem data-ui-sound={starred ? "unstar" : "star"} disabled={!bookmarks.data || file.pending || bookmarks.pending.has(`starred:${file.$id}`)} onSelect={() => bookmarks.toggle("starred", file)}>
                        <Star className={`size-4 ${starred ? "fill-amber-400 text-amber-500" : ""}`} aria-hidden="true" />
                        {starred ? "Remove star" : "Star file"}
                    </DropdownMenuItem>
                    {[
                        ...actionsDropdownItems,
                        ...(features.versionHistory
                            ? [
                                  {
                                      value: "versions",
                                      label: "Version history",
                                      icon: "/assets/icons/info.svg",
                                  },
                              ]
                            : []),
                        ...(features.protectedLinks
                            ? [
                                  {
                                      value: "protected-links",
                                      label: "Protected links",
                                      icon: "/assets/icons/share.svg",
                                  },
                              ]
                            : []),
                        ...(folders && destinations.length
                            ? [{ value: "move", label: "Move to", icon: "" }]
                            : []),
                    ]
                        .filter(
                            (item) =>
                                file.isOwner ||
                                ["details", "download", "move"].includes(
                                    item.value,
                                ),
                        )
                        .sort((a, b) => Number(a.value === "delete") - Number(b.value === "delete"))
                        .map((actionItem) => {
                            const Icon = actionIcons[actionItem.value] || Info;
                            return (
                                <DropdownMenuItem
                                    key={actionItem.value}
                                    className={
                                        actionItem.value === "delete"
                                            ? "text-rose-600 focus:bg-rose-50 focus:text-rose-700"
                                            : "text-slate-700"
                                    }
                                    onClick={(event) => {
                                        if (actionItem.value === "download") {
                                            handleDownload(event);
                                            return;
                                        }
                                        setAction(actionItem);
                                        if (actionItem.value === "rename")
                                            setName(file.name);
                                        if (actionItem.value === "move")
                                            setFolderId(NO_MOVE_DESTINATION);
                                        if (actionItem.value === "share") {
                                            setEmails([]);
                                            setExpiry(
                                                localDateTime(
                                                    file.shareExpiresAt,
                                                ),
                                            );
                                        }

                                        if (
                                            [
                                                "rename",
                                                "share",
                                                "delete",
                                                "details",
                                                "move",
                                            ].includes(actionItem.value) ||
                                            [
                                                "versions",
                                                "protected-links",
                                            ].includes(actionItem.value)
                                        ) {
                                            setIsModalOpen(true);
                                        }
                                    }}
                                >
                                    <Icon
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    {actionItem.label}
                                </DropdownMenuItem>
                            );
                        })}
                </DropdownMenuContent>
            </DropdownMenu>

            {renderDialogContent()}
        </Dialog>
    );
};
export default ActionDropdown;
