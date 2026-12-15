"use client";

import LazyFileActions from "@/components/LazyFileActions";

export function SharedAccessFileList({
  files,
}: {
  files: CloudenceFile[];
}) {
  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
      {files.map((file) => (
        <li
          key={file.$id}
          data-file-id={file.$id}
          className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-slate-50 sm:px-4"
        >
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-medium text-slate-900">
              <span>{file.name}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-normal text-slate-600">
                {file.users.join(", ")}
              </span>
            </p>
          </div>
          <LazyFileActions file={file} />
        </li>
      ))}
    </ul>
  );
}
