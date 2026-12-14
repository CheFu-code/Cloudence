"use client";

import { UploadCloud } from "lucide-react";
import {
  transition as motionTransition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { useWorkspaceFileDrop } from "@/hooks/use-workspace-file-drop";
import PresenceSurface, { PresenceGroup } from "@/components/PresenceSurface";

export default function WorkspaceFileDrop() {
  const destination = useWorkspaceFileDrop();
  const fade = useTempoTransition(motionTransition.fade);
  return (
    <PresenceGroup initial={false}>
      {destination !== null && (
        <PresenceSurface
          key="workspace-upload-drop"
          className="pointer-events-none fixed inset-3 z-[90] rounded-2xl border-2 border-dashed border-teal-500 bg-teal-50/20 p-4"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: fade }}
          transition={fade}
        >
          <div className="mx-auto flex w-fit max-w-full items-center gap-3 rounded-xl border border-teal-200 bg-white px-5 py-3 shadow-sm">
            <UploadCloud className="size-6 shrink-0 text-teal-700" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-teal-900">
                Drop files to upload
              </p>
              <p className="truncate text-xs text-slate-500">
                To {destination}
              </p>
            </div>
          </div>
        </PresenceSurface>
      )}
    </PresenceGroup>
  );
}
