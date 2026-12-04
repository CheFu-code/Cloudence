"use client";

import { useMemo, useState } from "react";
import LazyFileActions from "@/components/LazyFileActions";
import { Input } from "@/components/ui/input";

export default function SharedAccessList({
  files,
}: {
  files: CloudenceFile[];
}) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return files.filter((file) =>
      `${file.name}.${file.extension} ${file.users.join(" ")}`
        .toLowerCase()
        .includes(needle),
    );
  }, [files, query]);
  const collaborators = new Set(files.flatMap((file) => file.users)).size;

  return (
    <section className="w-full">
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-2xl font-bold text-slate-900">{files.length}</p>
          <p className="text-sm text-slate-600">Shared files</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-2xl font-bold text-slate-900">{collaborators}</p>
          <p className="text-sm text-slate-600">Unique collaborators</p>
        </div>
      </div>
      <Input
        aria-label="Search shared files"
        placeholder="Search shared files or collaborators"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="mb-5 max-w-xl bg-white"
      />
      {filtered.length ? (
        <ul className="space-y-3">
          {filtered.map((file) => (
            <li
              key={file.$id}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">
                  {file.name}.{file.extension}
                </p>
                <p className="mt-1 truncate text-sm text-slate-600">
                  {file.users.join(", ")}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {file.users.length} collaborator
                  {file.users.length === 1 ? "" : "s"}
                </p>
              </div>
              <LazyFileActions file={file} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          {query ? "No shared files match your search." : "No shared files yet."}
        </p>
      )}
      {files.length === 100 && (
        <p className="mt-4 text-xs text-slate-500">
          Showing the first 100 workspace files. Use file search to locate
          additional items.
        </p>
      )}
    </section>
  );
}
