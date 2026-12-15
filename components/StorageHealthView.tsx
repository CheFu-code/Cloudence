"use client";

import { useRouter } from "next/navigation";
import LazyFileActions from "@/components/LazyFileActions";
import type { StorageHealthReport } from "@/lib/actions/library.actions";
import { convertFileSize } from "@/lib/utils";

const categories = [
  ["duplicates", "Duplicate copies", "Matching file content. Compare before removing a copy."],
  ["versions", "Possible older versions", "Filename-based suggestions only; review before deleting."],
  ["largeMedia", "Large photos & media", "Photos over 10 MB; video and audio over 25 MB."],
  ["olderFiles", "Older files", "Unshared and unchanged for 90+ days; this does not mean unused."],
] as const;

export default function StorageHealthView({
  report,
}: {
  report: StorageHealthReport;
}) {
  const router = useRouter();
  const scanned = new Date(report.scannedAt).toLocaleString();
  return (
    <section className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-teal-100 bg-teal-50 p-5">
        <div>
          <p className="text-2xl font-bold text-slate-900">{convertFileSize(report.reviewedBytes)}</p>
          <p className="mt-1 text-sm text-slate-700">Potential space to review — suggestions are not guaranteed savings.</p>
          <p className="mt-2 text-xs text-slate-600">{report.scannedFiles.toLocaleString()} files checked · {report.duplicateBytes ? `${convertFileSize(report.duplicateBytes)} in duplicates` : "No duplicate bytes found"}</p>
        </div>
        <button type="button" onClick={() => router.refresh()} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">
          Rescan
        </button>
      </div>
      {(report.truncated || report.unhashedFiles > 0) && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          {report.truncated && <p>Partial scan: only the first 10,000 records were checked.</p>}
          {report.unhashedFiles > 0 && <p>{report.unhashedFiles.toLocaleString()} files could not be checked for duplicates.</p>}
        </div>
      )}
      {categories.map(([key, title, description]) => {
        const bucket = report.categories[key];
        return (
          <section key={key} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
                <p className="mt-1 text-sm text-slate-600">{description}</p>
              </div>
              <p className="text-right text-sm font-semibold text-slate-700">
                {bucket.count.toLocaleString()} files · {convertFileSize(bucket.bytes)}
              </p>
            </div>
            {bucket.items.length ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {bucket.items.map(({ file, reason, keepName }) => (
                  <li key={file.$id} data-file-id={file.$id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-900">
                        {file.name}.{file.extension}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">{convertFileSize(file.size)} · {reason}{keepName ? ` · Suggested keep: ${keepName}` : ""}</p>
                      {file.users.length > 0 && <p className="mt-1 text-xs font-medium text-amber-800">Shared file — review collaborator access before changing it.</p>}
                    </div>
                    <LazyFileActions file={file} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">Nothing to review in this category.</p>
            )}
          </section>
        );
      })}
      <p className="text-xs text-slate-500">Last scanned {scanned}. Nothing is deleted automatically.</p>
    </section>
  );
}
