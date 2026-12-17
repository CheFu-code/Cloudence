"use client";

import { normalizeFile } from "@/lib/cloudence-file";
import { activeWorkspaceAccount } from '@/lib/cache/browser-workspace';

function accountHeaders() {
  const account = activeWorkspaceAccount();
  return { 'x-chefu-app': 'cloudence', ...(account ? { 'x-chefu-account': account } : {}) };
}

export class UploadError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "UploadError";
  }
}

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "https://api.chefu.co.za";

async function request(
  path: string,
  init: RequestInit,
): Promise<Record<string, unknown>> {
  const response = await fetch(`${API_BASE_URL.replace(/\/$/, "")}${path}`, {
    ...init,
    credentials: "include",
    headers: accountHeaders(),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message || data?.error;
    throw new Error(
      Array.isArray(message)
        ? message.join(" ")
        : message || "Request failed. Please try again.",
    );
  }
  return data || {};
}

export async function checkUploadDuplicate(sha256: string, size: number, signal?: AbortSignal): Promise<{ duplicate: boolean; name?: string }> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, 8000);
  try {
    const response = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/cloudence/files/upload-check`, {
      method: 'POST', credentials: 'include', cache: 'no-store', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...accountHeaders() },
      body: JSON.stringify({ sha256, size }),
    });
    if (!response.ok) throw new Error('Duplicate check unavailable.');
    const data = await response.json();
    return { duplicate: data?.duplicate === true, ...(typeof data?.name === 'string' ? { name: data.name } : {}) };
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
}

export function uploadFile(
  file: File,
  options: {
    signal?: AbortSignal;
    onProgress?: (percent: number) => void;
    folderId?: string;
    versionOf?: string;
  } = {},
): Promise<CloudenceFile & { duplicate?: boolean }> {
  const body = new FormData();
  body.append("file", file, file.name);
  body.append("name", file.name);
  if (options.folderId) body.append("folderId", options.folderId);
  if (options.versionOf) body.append("versionOf", options.versionOf);
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) {
      reject(new DOMException("Upload canceled.", "AbortError"));
      return;
    }
    const xhr = new XMLHttpRequest();
    const cleanup = () => options.signal?.removeEventListener("abort", cancel);
    const fail = (error: Error) => {
      cleanup();
      reject(error);
    };
    const cancel = () => {
      xhr.abort();
      fail(new DOMException("Upload canceled.", "AbortError"));
    };
    xhr.open("POST", `${API_BASE_URL.replace(/\/$/, "")}/cloudence/files`);
    xhr.withCredentials = true;
    xhr.setRequestHeader("x-chefu-app", "cloudence");
    const account = activeWorkspaceAccount();
    if (account) xhr.setRequestHeader('x-chefu-account', account);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0)
        options.onProgress?.(
          Math.min(100, Math.floor((event.loaded / event.total) * 100)),
        );
    };
    xhr.upload.onload = () => options.onProgress?.(100);
    xhr.onerror = () =>
      fail(new Error("Upload failed. Check your connection and try again."));
    xhr.onabort = () =>
      fail(new DOMException("Upload canceled.", "AbortError"));
    xhr.onload = () => {
      let data: Record<string, unknown> | null = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* The API may return a plain-text error. */
      }
      if (xhr.status < 200 || xhr.status >= 300 || !data?.id) {
        const message = data?.message || data?.error;
        fail(
          new UploadError(
            Array.isArray(message)
              ? message.join(" ")
              : typeof message === "string"
                ? message
                : "Upload failed. Please try again.",
            xhr.status,
          ),
        );
        return;
      }
      cleanup();
      resolve({ ...normalizeFile(data), ...(data.duplicate === true ? { duplicate: true } : {}) });
    };
    options.signal?.addEventListener("abort", cancel, { once: true });
    try {
      xhr.send(body);
    } catch (error) {
      fail(
        error instanceof Error
          ? error
          : new Error("Upload failed. Please try again."),
      );
    }
  });
}

export async function signOutUser(): Promise<void> {
  await request("/auth/session?global=true", { method: "DELETE" });
}
