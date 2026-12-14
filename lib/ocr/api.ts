import type {
  ContentPage,
  ContentSearchResponse,
  IndexableFile,
  OcrLanguage,
} from "./types";

export class ContentSearchError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}
async function request<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const base = (
    process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.chefu.co.za"
  ).replace(/\/$/, "");
  const response = await fetch(`${base}/cloudence/content-search${path}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "include",
    cache: "no-store",
    signal,
    headers: {
      "x-chefu-app": "cloudence",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new ContentSearchError(
      typeof data?.message === "string"
        ? data.message
        : "Content search is unavailable. Please try again.",
      response.status,
    );
  return data as T;
}
export type ContentClaim =
  | { state: "claimed"; lease: string; file: IndexableFile; revision: string }
  | {
      state: "processing" | "completed";
      confidence?: number | null;
      truncated?: boolean;
    };
export const claimContentIndex = (
  id: string,
  language: OcrLanguage,
  signal?: AbortSignal,
) =>
  request<ContentClaim>(
    `/files/${encodeURIComponent(id)}/claim`,
    { language },
    signal,
  );
export const saveContentIndex = (
  id: string,
  result: {
    lease: string;
    state: "completed" | "failed" | "pending";
    pages?: ContentPage[];
    truncated?: boolean;
  },
  signal?: AbortSignal,
) => request(`/files/${encodeURIComponent(id)}/result`, result, signal);
export const contentCandidates = (cursor?: string, signal?: AbortSignal) =>
  request<{ files: IndexableFile[]; nextCursor: string | null }>(
    `/candidates${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    undefined,
    signal,
  );
export const searchContent = (
  query: string,
  cursor?: string,
  signal?: AbortSignal,
) => request<ContentSearchResponse>("/search", { query, cursor }, signal);
