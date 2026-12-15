"use client";

import { useId, useState } from "react";
import { ChevronDown, Users, UserMinus } from "lucide-react";
import { sharingExpiry, type fileRecipients } from "@/lib/shared-by-me";
import { SharingStatus } from "./SharingStatus";

export function SharingRecipients({
  recipients,
  disabled,
  onRemove,
  onManageFolder,
}: {
  recipients: ReturnType<typeof fileRecipients>;
  disabled?: boolean;
  onRemove?: (email: string, viaFolder: boolean) => void;
  onManageFolder?: (folder: CloudenceFolder) => void;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const active = recipients.filter((value) => value.status === "active").length;
  if (!recipients.length)
    return (
      <p className="col-start-2 row-start-2 text-[11px] text-slate-500 sm:col-start-3 sm:row-start-1">
        Protected links only
      </p>
    );
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="col-start-2 row-start-2 flex w-fit items-center gap-1.5 rounded-md py-1 text-[11px] font-medium text-slate-600 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 sm:col-start-3 sm:row-start-1 sm:px-2 sm:text-xs"
      >
        <Users className="size-3.5 shrink-0" aria-hidden="true" />
        {recipients.length} {recipients.length === 1 ? "person" : "people"}
        <span className={active ? "text-teal-700" : "text-rose-600"}>
          · {active} active
        </span>
        <ChevronDown
          className={`size-3 shrink-0 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="col-span-full row-start-3 min-w-0 sm:row-start-2"
      >
        {open && (
          <ul
            className="mt-2 max-h-72 space-y-1 overflow-y-auto overscroll-contain rounded-lg border border-slate-100 bg-slate-50 p-1.5"
            aria-label="People with access"
          >
            {recipients.map((recipient) => (
              <li
                key={recipient.email}
                className="flex min-w-0 items-start justify-between gap-2 rounded-md bg-white p-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="break-all text-xs font-medium text-slate-800">
                    {recipient.email}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <SharingStatus status={recipient.status} />
                    <span className="text-[10px] text-slate-500">
                      Viewer · {sharingExpiry(recipient.expiresAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {recipient.viaFolder
                      ? recipient.direct
                        ? "Direct file access and folder access"
                        : "Inherited from folder"
                      : "Direct file access"}
                  </p>
                  {recipient.viaFolder &&
                    recipient.direct &&
                    recipient.directExpiry && (
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        Direct expiry: {sharingExpiry(recipient.directExpiry)}.
                        Folder access has no expiry.
                      </p>
                    )}
                  {recipient.folder &&
                    onManageFolder &&
                    recipient.viaFolder && (
                      <button
                        type="button"
                        disabled={recipient.folder.pending}
                        onClick={() => onManageFolder(recipient.folder!)}
                        className="mt-1 text-[11px] font-medium text-teal-700 underline underline-offset-2 disabled:opacity-50"
                      >
                        Manage folder access
                      </button>
                    )}
                </div>
                {recipient.direct && onRemove && (
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remove direct file access for ${recipient.email}`}
                    title="Remove direct file access"
                    data-ui-sound="remove"
                    onClick={() =>
                      onRemove(recipient.email, recipient.viaFolder)
                    }
                    className="flex size-8 shrink-0 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 disabled:opacity-50"
                  >
                    <UserMinus className="size-4" aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
