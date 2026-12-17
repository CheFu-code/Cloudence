"use client";

import { WorkspaceLink } from "./WorkspaceLink";
import { FileSearch, Loader2, RotateCcw, ScanText, X } from "lucide-react";
import { useWorkspaceFeatures } from "./WorkspacePlanProvider";
import { useContentIndex } from "./ContentIndexProvider";
import { useContentSearch } from "@/hooks/use-content-search";
import { contentFileUrl } from "@/lib/ocr/types";
import { Button } from "./ui/button";
import { FilePreviewLink } from "./FilePreviewLink";

function Highlight({ text, query }: { text: string; query: string }) {
  const words = [...new Set(query.match(/[\p{L}\p{N}]+/gu) || [])].slice(0, 12);
  if (!words.length) return <>{text}</>;
  const expression = new RegExp(`(${words.join("|")})`, "giu");
  return (
    <>
      {text.split(expression).map((part, index) =>
        index % 2 ? (
          <mark key={index} className="rounded-sm bg-teal-100 text-teal-950">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}
export default function ContentSearchPanel({ query }: { query: string }) {
  const { contentSearch } = useWorkspaceFeatures();
  const { jobs, scanning, more, scan, enqueue, cancel } = useContentIndex();
  const { results, loading, error, nextCursor, retry, loadMore } =
    useContentSearch(query, true);
  if (!contentSearch)
    return (
      <div className="space-y-3 p-2 text-sm text-slate-600">
        <ScanText className="size-6 text-teal-700" aria-hidden="true" />
        <p className="font-semibold text-slate-900">
          Search inside your documents
        </p>
        <p>
          Find words and phrases in images, screenshots and scanned PDFs with
          Pro or Pro Plus.
        </p>
        <Button asChild size="sm">
          <WorkspaceLink href="/pricing">Explore Pro plans</WorkspaceLink>
        </Button>
      </div>
    );
  const active = jobs.filter(
    (job) => job.state === "processing" || job.stage === "Waiting to index",
  );
  const visibleJobs = [
    ...active,
    ...jobs.filter((job) => !active.includes(job)).reverse(),
  ].slice(0, 3);
  return (
    <div className="space-y-3 text-sm" data-sentry-block>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <span className="text-xs text-slate-500">
          English · images & PDFs · up to 20 MB / 30 pages
        </span>
        <Button
          size="sm"
          variant="ghost"
          disabled={scanning || active.length >= 25}
          onClick={() => {
            scan();
          }}
          className="h-8 gap-1.5 px-2 text-xs text-teal-700"
        >
          {scanning ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <ScanText className="size-3.5" />
          )}
          {more ? "Index next files" : "Index existing files"}
        </Button>
      </div>
      {visibleJobs.length > 0 && (
        <div
          className="space-y-2 rounded-lg bg-slate-50 p-2"
          role="region"
          aria-label="Content indexing status"
        >
          <p className="text-xs font-medium text-slate-600">
            {active.length
              ? `${active.length} file${active.length === 1 ? "" : "s"} waiting or indexing`
              : "Recent indexing"}
          </p>
          {visibleJobs.map((job) => (
            <div key={job.file.id} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-800">
                  {job.file.name}
                </p>
                <p
                  className={`text-[11px] ${job.error ? "text-rose-700" : "text-slate-500"}`}
                  title={job.error}
                >
                  {job.error || job.stage}
                  {job.state === "processing" ? ` · ${job.progress}%` : ""}
                </p>
                {job.state === "processing" && (
                  <progress
                    className="h-1 w-full accent-teal-600"
                    value={job.progress}
                    max={100}
                    aria-label={`Indexing ${job.file.name}`}
                  />
                )}
              </div>
              {active.includes(job) ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  onClick={() => cancel(job.file.id)}
                  aria-label={`Cancel indexing ${job.file.name}`}
                >
                  <X className="size-3.5" />
                </Button>
              ) : job.state !== "completed" ? (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 text-teal-700"
                  onClick={() => enqueue(job.file)}
                  aria-label={`Retry indexing ${job.file.name}`}
                >
                  <RotateCcw className="size-3.5" />
                </Button>
              ) : null}
            </div>
          ))}
          {jobs.length > visibleJobs.length && (
            <p className="text-[11px] text-slate-500">
              Showing {visibleJobs.length} of {jobs.length} recent files.
              Uploads and browsing remain available.
            </p>
          )}
        </div>
      )}
      {loading && (
        <p
          className="flex items-center gap-2 py-2 text-xs text-slate-500"
          role="status"
        >
          <Loader2 className="size-3.5 animate-spin" />
          Searching contents…
        </p>
      )}
      {error ? (
        <div className="space-y-2 py-2">
          <p className="text-xs text-rose-700" role="alert">
            {error}
          </p>
          <Button variant="ghost" size="sm" onClick={retry}>
            Try again
          </Button>
        </div>
      ) : (
        <ul className="space-y-1" aria-label="Content search results">
          {results.map((file) => (
            <li key={file.id}>
              <FilePreviewLink
                file={{ ...file, $id: file.id, url: contentFileUrl(file.id) }}
                page={file.page}
                className="block rounded-lg p-2 outline-none transition-colors hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <p className="truncate text-sm font-medium text-slate-800">
                  <Highlight text={file.name} query={query} />
                </p>
                <p className="mt-1 break-words text-xs leading-relaxed text-slate-600">
                  <Highlight
                    text={file.snippet || "No text snippet available."}
                    query={query}
                  />
                </p>
                <p className="mt-1 text-[10px] text-slate-400">
                  Page {file.page}
                  {file.confidence !== null
                    ? ` · ${Math.round(file.confidence)}% OCR confidence`
                    : " · PDF text"}
                  {file.truncated ? " · partial index" : ""}
                </p>
              </FilePreviewLink>
            </li>
          ))}
        </ul>
      )}
      {!error && !loading && !results.length && (
        <div className="space-y-1 py-3 text-center text-xs text-slate-500">
          <FileSearch
            className="mx-auto mb-2 size-5 text-teal-600"
            aria-hidden="true"
          />
          <p>
            {query.trim().length < 2
              ? "Type at least 2 characters to search inside files."
              : active.length
                ? "No matches yet. Some files are still being indexed."
                : "No content matches found."}
          </p>
          <p>
            New supported uploads index automatically. Index older files above.
          </p>
        </div>
      )}
      {nextCursor && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-teal-700"
          disabled={loading}
          onClick={loadMore}
        >
          Search more indexed files
        </Button>
      )}
    </div>
  );
}
