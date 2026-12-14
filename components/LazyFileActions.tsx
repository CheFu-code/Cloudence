"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { MoreHorizontal, CloudUpload } from "lucide-react";

const FileActions = dynamic(() => import("./ActionDropdown"), {
  ssr: false,
  loading: () => (
    <button type="button" disabled aria-label="Loading file actions" className="flex size-8 shrink-0 items-center justify-center rounded-md text-slate-400">
      <MoreHorizontal className="size-4" aria-hidden="true" />
    </button>
  ),
});

export default function LazyFileActions({ file, folders }: { file: CloudenceFile; folders?: CloudenceFolder[] }) {
  const [activated, setActivated] = useState(false);
  if (file.pending && !activated) return <span role="status" aria-label={`Saving ${file.name}`} className="flex size-8 shrink-0 items-center justify-center text-teal-600"><CloudUpload className="size-4" /></span>;
  if (activated) return <FileActions file={file} folders={folders} initialOpen />;
  return (
    <button
      type="button" aria-label={`Actions for ${file.name}`} aria-haspopup="menu" aria-expanded={false}
      className="flex size-8 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600" onClick={() => setActivated(true)}
    >
      <MoreHorizontal className="size-4" aria-hidden="true" />
    </button>
  );
}
