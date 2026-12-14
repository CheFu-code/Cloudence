"use client";

import type { ReactNode } from "react";
import { useToast } from "@/hooks/use-toast";

/** Use the persistent uploader so adding the first file cannot unmount its queue. */
export default function WorkspaceUploadLink({
  children,
}: {
  children: ReactNode;
}) {
  const { toast } = useToast();
  const openUploader = () => {
    const trigger = Array.from(
      document.querySelectorAll<HTMLButtonElement>(
        "[data-workspace-upload-trigger]",
      ),
    ).find((button) => button.getClientRects().length > 0);
    if (trigger && !trigger.disabled) {
      trigger.click();
      return;
    }
    toast({
      title: trigger
        ? "An upload is already in progress"
        : "Could not open the uploader",
      description: trigger
        ? "Wait for the current upload to finish, then try again."
        : "Please refresh and try again.",
      ...(trigger ? {} : { variant: "destructive" as const }),
    });
  };
  return (
    <button
      type="button"
      onClick={openUploader}
      className="rounded-sm font-semibold text-teal-700 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-900 hover:decoration-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
    >
      {children}
    </button>
  );
}
