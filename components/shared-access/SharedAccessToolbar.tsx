"use client";

import { Input } from "@/components/ui/input";
import { X } from "lucide-react";

interface Props {
  fileCount: number;
  collaboratorCount: number;
  query: string;
  onQueryChange: (query: string) => void;
}

export function SharedAccessToolbar({
  fileCount,
  collaboratorCount,
  query,
  onQueryChange,
}: Props) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-h-9 items-center gap-4 text-sm">
        <p className="text-slate-600">
          <span className="font-semibold tabular-nums text-slate-900">
            {fileCount}
          </span>{" "}
          shared files
        </p>
        <span aria-hidden="true" className="h-4 border-l border-slate-300" />
        <p className="text-slate-600">
          <span className="font-semibold tabular-nums text-slate-900">
            {collaboratorCount}
          </span>{" "}
          collaborators
        </p>
      </div>
      <div className="relative w-full sm:max-w-xs">
        <Input
          aria-label="Search shared files"
          placeholder="Search files or people..."
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          className="h-9 rounded-lg border-slate-200 bg-white pr-9 text-sm"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onQueryChange("")}
            className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
