"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useWorkspaceFeatures } from "./WorkspacePlanProvider";
import { useToast } from "@/hooks/use-toast";
import {
  claimContentIndex,
  contentCandidates,
  saveContentIndex,
  ContentSearchError,
} from "@/lib/ocr/api";
import { subscribeIndexUploads } from "@/lib/ocr/upload-events";
import {
  supportsContentIndex,
  type ContentJob,
  type IndexableFile,
} from "@/lib/ocr/types";
import type { createBrowserOcrProcessor } from "@/lib/ocr/browser-processor";

type IndexContext = {
  jobs: ContentJob[];
  revision: number;
  scanning: boolean;
  more: boolean;
  enqueue: (file: IndexableFile) => void;
  cancel: (id: string) => void;
  scan: () => Promise<void>;
};
const Context = createContext<IndexContext>({
  jobs: [],
  revision: 0,
  scanning: false,
  more: false,
  enqueue: () => {},
  cancel: () => {},
  scan: async () => {},
});

export function ContentIndexProvider({ children }: { children: ReactNode }) {
  const { contentSearch } = useWorkspaceFeatures();
  const { toast } = useToast();
  const [jobs, setJobs] = useState<ContentJob[]>([]);
  const [revision, setRevision] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [more, setMore] = useState(false);
  const pending = useRef<IndexableFile[]>([]);
  const known = useRef(new Set<string>());
  const running = useRef(false);
  const current = useRef<{ id: string; controller: AbortController }>();
  const scanningController = useRef<AbortController>();
  const cursor = useRef<string>();
  const mounted = useRef(true);
  const allowed = useRef(contentSearch);
  allowed.current = contentSearch;
  const update = useCallback((id: string, patch: Partial<ContentJob>) => {
    if (mounted.current)
      setJobs((previous) =>
        previous.map((job) =>
          job.file.id === id ? { ...job, ...patch } : job,
        ),
      );
  }, []);

  const drain = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    let processor: ReturnType<typeof createBrowserOcrProcessor> | undefined;
    try {
      while (pending.current.length && mounted.current && allowed.current) {
        const file = pending.current.shift()!;
        const controller = new AbortController();
        current.current = { id: file.id, controller };
        // A stuck decode/worker cannot hold the queue forever; allow retry.
        const timer = setTimeout(
          () => controller.abort("timeout"),
          15 * 60_000,
        );
        let lease: string | undefined;
        update(file.id, {
          state: "processing",
          stage: "Checking index",
          progress: 0,
          error: undefined,
        });
        try {
          const claim = await claimContentIndex(
            file.id,
            "eng",
            controller.signal,
          );
          if (claim.state !== "claimed") {
            update(file.id, {
              state: claim.state === "completed" ? "completed" : "pending",
              stage:
                claim.state === "completed"
                  ? "Already searchable"
                  : "Indexing in another tab. Check again shortly.",
              confidence: claim.confidence,
              progress: claim.state === "completed" ? 100 : 0,
            });
            continue;
          }
          lease = claim.lease;
          if (!processor)
            processor = (
              await import("@/lib/ocr/browser-processor")
            ).createBrowserOcrProcessor();
          const result = await processor.process(
            claim.file,
            "eng",
            controller.signal,
            (progress, stage) => {
              update(file.id, {
                progress: Math.min(99, Math.floor(progress * 100)),
                stage,
              });
            },
          );
          const confidencePages = result.pages.filter(
            (page) => page.confidence !== null,
          );
          const confidence = confidencePages.length
            ? confidencePages.reduce((sum, page) => sum + page.confidence!, 0) /
              confidencePages.length
            : null;
          update(file.id, { stage: "Saving searchable text", progress: 99 });
          await saveContentIndex(
            file.id,
            { lease, state: "completed", ...result },
            controller.signal,
          );
          update(file.id, {
            state: "completed",
            progress: 100,
            confidence,
            truncated: result.truncated,
            stage: result.pages.every((page) => !page.text.trim())
              ? "No readable text found"
              : confidence !== null && confidence < 60
                ? "Searchable · low recognition confidence"
                : result.truncated
                  ? "Searchable · text limit reached"
                  : "Ready to search",
          });
          if (mounted.current) setRevision((value) => value + 1);
        } catch (error) {
          const aborted = controller.signal.aborted;
          const timedOut = controller.signal.reason === "timeout";
          const message = timedOut
            ? "Indexing took too long. Try a smaller document."
            : error instanceof Error
              ? error.message
              : "Could not index this file.";
          update(file.id, {
            state: aborted && !timedOut ? "pending" : "failed",
            stage:
              aborted && !timedOut
                ? "Canceled. Retry when ready."
                : "Indexing failed",
            error: aborted && !timedOut ? undefined : message,
            progress: 0,
          });
          if (lease)
            await saveContentIndex(
              file.id,
              { lease, state: aborted && !timedOut ? "pending" : "failed" },
              AbortSignal.timeout(10_000),
            ).catch(() => {});
          if (!aborted && mounted.current)
            toast({
              title: "Content indexing failed",
              description: message,
              className: "error-toast",
            });
          if (
            error instanceof ContentSearchError &&
            (error.status === 401 ||
              error.status === 403 ||
              error.status === 429 ||
              error.status === 404)
          ) {
            // Stop automatic work after authorization/rate/backend failures.
            pending.current.splice(0).forEach((queued) => {
              known.current.delete(queued.id);
              update(queued.id, {
                state: "pending",
                stage: "Paused. Retry when content indexing is available.",
              });
            });
          }
          // A failed startup/worker must not poison the next queued document.
          await processor?.dispose();
          processor = undefined;
        } finally {
          clearTimeout(timer);
          known.current.delete(file.id);
          current.current = undefined;
        }
      }
    } finally {
      await processor?.dispose();
      running.current = false;
    }
  }, [toast, update]);

  const enqueue = useCallback(
    (file: IndexableFile) => {
      if (
        !allowed.current ||
        !supportsContentIndex(file) ||
        known.current.has(file.id)
      )
        return;
      if (pending.current.length >= 50) {
        toast({
          title: "Index queue is full",
          description: "Let current files finish, then index more files.",
        });
        return;
      }
      known.current.add(file.id);
      pending.current.push(file);
      setJobs((previous) => [
        ...previous.filter((job) => job.file.id !== file.id).slice(-59),
        { file, state: "pending", progress: 0, stage: "Waiting to index" },
      ]);
      drain().catch(() => {});
    },
    [drain, toast],
  );
  const cancel = useCallback(
    (id: string) => {
      pending.current = pending.current.filter((file) => file.id !== id);
      if (current.current?.id === id) current.current.controller.abort();
      else {
        known.current.delete(id);
        update(id, { state: "pending", stage: "Canceled. Retry when ready." });
      }
    },
    [update],
  );
  const scan = useCallback(async () => {
    if (!allowed.current || scanningController.current) return;
    const controller = new AbortController();
    scanningController.current = controller;
    setScanning(true);
    try {
      const batch = await contentCandidates(cursor.current, controller.signal);
      if (!mounted.current) return;
      cursor.current = batch.nextCursor || undefined;
      setMore(Boolean(batch.nextCursor));
      batch.files.forEach(enqueue);
      if (!batch.files.length)
        toast({
          title: batch.nextCursor
            ? "These files are already indexed or unsupported"
            : "Your supported files are up to date",
          description: batch.nextCursor
            ? "Choose “Index next files” to continue."
            : "New supported uploads are indexed automatically.",
        });
    } catch (error) {
      if (!controller.signal.aborted)
        toast({
          title: "Could not check files",
          description:
            error instanceof Error ? error.message : "Please try again.",
          className: "error-toast",
        });
    } finally {
      scanningController.current = undefined;
      if (mounted.current) setScanning(false);
    }
  }, [enqueue, toast]);

  useEffect(() => {
    mounted.current = true;
    const knownFiles = known.current;
    return () => {
      mounted.current = false;
      pending.current = [];
      knownFiles.clear();
      current.current?.controller.abort();
      scanningController.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!contentSearch) {
      pending.current = [];
      known.current.clear();
      current.current?.controller.abort();
      scanningController.current?.abort();
      setJobs([]);
      return;
    }
    return subscribeIndexUploads(enqueue);
  }, [contentSearch, enqueue]);
  const value = useMemo(
    () => ({ jobs, revision, scanning, more, enqueue, cancel, scan }),
    [jobs, revision, scanning, more, enqueue, cancel, scan],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export const useContentIndex = () => useContext(Context);
