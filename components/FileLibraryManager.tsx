"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  createProtectedLink,
  getFileVersionDownloadUrl,
  getFileVersions,
  getProtectedLinks,
  removeFileVersion,
  restoreFileVersion,
  revokeProtectedLink,
  type ProtectedLink,
  type RetainedFile,
} from "@/lib/actions/library.actions";
import { uploadFile } from "@/lib/client-api";
import { indexUploadedFile } from "@/lib/ocr/upload-events";
import { refreshWorkspace } from "@/lib/actions/file.actions";
import {
  activeWorkspaceAccount,
  invalidateBrowserWorkspace,
} from "@/lib/cache/browser-workspace";
import { convertFileSize } from "@/lib/utils";
import { useWorkspaceFeatures } from "./WorkspacePlanProvider";
import { useToast } from "@/hooks/use-toast";
import { useWorkspaceAccount } from "./WorkspaceCacheProvider";

type Props = { file: CloudenceFile; mode: "versions" | "links" };

function useFileLibrary(file: CloudenceFile, mode: Props["mode"]) {
  const account = useWorkspaceAccount();
  const mounted = useRef(false);
  const readGeneration = useRef(0);
  const operationPending = useRef(false);
  const features = useWorkspaceFeatures();
  const { toast } = useToast();
  const [versions, setVersions] = useState<RetainedFile[]>([]);
  const [links, setLinks] = useState<ProtectedLink[]>([]);
  const [canRestore, setCanRestore] = useState(false);
  const [password, setPassword] = useState("");
  const [days, setDays] = useState("7");
  const [maxDownloads, setMaxDownloads] = useState("10");
  const [createdUrl, setCreatedUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!mounted.current || activeWorkspaceAccount() !== account) return;
    const generation = ++readGeneration.current;
    const current = () =>
      mounted.current &&
      generation === readGeneration.current &&
      activeWorkspaceAccount() === account;
    setError("");
    try {
      if (mode === "versions") {
        const result = await getFileVersions(file.$id);
        if (!current()) return;
        setVersions(result.versions);
        setCanRestore(result.canRestore);
      } else {
        const result = await getProtectedLinks(file.$id);
        if (current()) setLinks(result.links);
      }
    } catch (requestError) {
      if (current())
        setError(
          requestError instanceof Error
            ? requestError.message
            : "The file library could not be loaded.",
        );
    }
  }, [account, file.$id, mode]);

  const run = async (
    operation: () => Promise<void>,
    successMessage: string,
    optimistic?: () => () => void,
    readOnly = false,
  ) => {
    if (
      operationPending.current ||
      !mounted.current ||
      activeWorkspaceAccount() !== account
    )
      return;
    operationPending.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    const rollback = optimistic?.();
    try {
      await operation();
      if (activeWorkspaceAccount() !== account) return;
      if (!readOnly) invalidateBrowserWorkspace();
      if (!mounted.current) return;
      setMessage(successMessage);
      toast({ title: successMessage });
      if (!readOnly) await load();
    } catch (requestError) {
      if (!mounted.current || activeWorkspaceAccount() !== account) return;
      rollback?.();
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The request could not be completed.",
      );
      toast({
        title: "Could not complete action",
        description:
          requestError instanceof Error
            ? requestError.message
            : "Please try again.",
        variant: "destructive",
      });
    } finally {
      operationPending.current = false;
      if (mounted.current) setBusy(false);
    }
  };

  const uploadVersion = async (selected: File | undefined) => {
    if (!selected) return;
    const extension = selected.name.split(".").pop()?.toLowerCase();
    if (extension !== file.extension.toLowerCase()) {
      setError(`Choose a .${file.extension} file to replace this version.`);
      return;
    }
    await run(async () => {
      const uploaded = await uploadFile(selected, { versionOf: file.$id });
      if (activeWorkspaceAccount() !== account) return;
      indexUploadedFile(uploaded);
      await refreshWorkspace();
    }, "New version uploaded.");
  };

  const downloadVersion = async (version: RetainedFile) => {
    await run(
      async () => {
        const popup = window.open("about:blank", "_blank");
        try {
          const result = await getFileVersionDownloadUrl(file.$id, version.id);
          if (activeWorkspaceAccount() !== account) {
            popup?.close();
            return;
          }
          if (popup) {
            popup.opener = null;
            popup.location.href = result.downloadUrl;
          } else {
            const anchor = document.createElement("a");
            anchor.href = result.downloadUrl;
            anchor.target = "_blank";
            anchor.rel = "noopener noreferrer";
            anchor.click();
          }
        } catch (requestError) {
          popup?.close();
          throw requestError;
        }
      },
      "Download opened.",
      undefined,
      true,
    );
  };

  const createLink = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await run(async () => {
      const result = await createProtectedLink(file.$id, {
        password,
        days: Number(days),
        maxDownloads: Number(maxDownloads),
      });
      if (!mounted.current || activeWorkspaceAccount() !== account) return;
      setCreatedUrl(result.url);
      setPassword("");
    }, "Protected link created. Save it now; it will not be shown again.");
  };

  const copyLink = async () => {
    if (!createdUrl) return;
    try {
      await navigator.clipboard.writeText(createdUrl);
      if (!mounted.current || activeWorkspaceAccount() !== account) return;
      setMessage("Link copied. Send the password separately.");
      toast({
        title: "Link copied",
        description: "Send the password separately.",
      });
    } catch {
      setError("Could not copy the link. Select and copy it manually.");
      toast({
        title: "Could not copy link",
        description: "Select and copy it manually.",
        variant: "destructive",
      });
    }
  };

  const restoreVersion = (version: RetainedFile) => {
    if (
      window.confirm(
        "Restore this version? The current contents will be retained in its place.",
      )
    )
      return run(
        () =>
          restoreFileVersion(file.$id, version.id).then(() => {
            if (activeWorkspaceAccount() === account) indexUploadedFile(file);
          }),
        "Version restored.",
      );
  };
  const deleteVersion = (version: RetainedFile) => {
    if (
      !window.confirm("Permanently remove this version? This cannot be undone.")
    )
      return;
    return run(
      () => removeFileVersion(file.$id, version.id).then(() => undefined),
      "Version removed.",
      () => {
        const previous = versions;
        setVersions((items) => items.filter((item) => item.id !== version.id));
        return () => setVersions(previous);
      },
    );
  };
  const revokeLink = (link: ProtectedLink) => {
    if (
      !window.confirm(
        "Revoke this protected link? Anyone using it will immediately lose access.",
      )
    )
      return;
    return run(
      () => revokeProtectedLink(file.$id, link.id).then(() => undefined),
      "Protected link revoked.",
      () => {
        const previous = links;
        const previousUrl = createdUrl;
        setCreatedUrl("");
        setLinks((items) =>
          items.map((item) =>
            item.id === link.id ? { ...item, revoked: true } : item,
          ),
        );
        return () => {
          setLinks(previous);
          setCreatedUrl(previousUrl);
        };
      },
    );
  };
  const selectVersion = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    await uploadVersion(input.files?.[0]);
    input.value = "";
  };

  useEffect(() => {
    mounted.current = true;
    load().catch(() => undefined);
    return () => {
      mounted.current = false;
      readGeneration.current++;
    };
  }, [load]);

  return {
    features,
    versions,
    links,
    canRestore,
    password,
    setPassword,
    days,
    setDays,
    maxDownloads,
    setMaxDownloads,
    createdUrl,
    busy,
    error,
    message,
    downloadVersion,
    createLink,
    copyLink,
    restoreVersion,
    deleteVersion,
    revokeLink,
    selectVersion,
  };
}

export default function FileLibraryManager(props: Props) {
  const account = useWorkspaceAccount();
  return (
    <FileLibraryContent
      key={`${account}:${props.file.$id}:${props.mode}`}
      {...props}
    />
  );
}

function FileLibraryContent({ file, mode }: Props) {
  const {
    features,
    versions,
    links,
    canRestore,
    password,
    setPassword,
    days,
    setDays,
    maxDownloads,
    setMaxDownloads,
    createdUrl,
    busy,
    error,
    message,
    downloadVersion,
    createLink,
    copyLink,
    restoreVersion,
    deleteVersion,
    revokeLink,
    selectVersion,
  } = useFileLibrary(file, mode);

  if (mode === "versions") {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-6 text-slate-600">
          Pro Plus keeps up to five previous versions. Older versions count
          toward storage. Restoring swaps the selected version with the current
          contents.
        </p>
        {canRestore && features.versionHistory ? (
          <label className="inline-flex cursor-pointer rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">
            Upload new version
            <input
              type="file"
              className="sr-only"
              onChange={selectVersion}
              disabled={busy}
            />
          </label>
        ) : (
          <p className="text-sm text-slate-600">
            Upgrade to Pro Plus to upload, download or restore versions. You can
            still remove retained versions.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="text-sm text-teal-800">
            {message}
          </p>
        )}
        {versions.length ? (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {versions.map((version) => (
              <li
                key={version.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {version.createdAt
                      ? new Date(version.createdAt).toLocaleString()
                      : "Previous version"}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {convertFileSize(version.size)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canRestore && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => restoreVersion(version)}
                        className="rounded border border-teal-700 px-3 py-1.5 text-xs font-semibold text-teal-800 disabled:opacity-50"
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => downloadVersion(version)}
                        className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-50"
                      >
                        Download
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => deleteVersion(version)}
                    className="rounded border border-error/30 px-3 py-1.5 text-xs font-semibold text-error disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
            No previous versions yet.
          </p>
        )}
        {busy && (
          <p role="status" className="text-xs text-slate-500">
            Working…
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm leading-6 text-slate-600">
        Pro Plus only. Anyone with the link and password can download. Send the
        password separately. Links expire and can be revoked at any time.
      </p>
      {features.protectedLinks && (
        <form
          onSubmit={createLink}
          className="space-y-3 rounded-lg border border-slate-200 p-4"
        >
          <label className="block text-sm font-medium text-slate-700">
            Password (8–128 characters)
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={128}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
              disabled={busy}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Expires in days (1–30)
              <input
                type="number"
                min={1}
                max={30}
                step={1}
                required
                value={days}
                onChange={(event) => setDays(event.target.value)}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
                disabled={busy}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Maximum download sessions
              <input
                type="number"
                min={1}
                max={10000}
                step={1}
                required
                value={maxDownloads}
                onChange={(event) => setMaxDownloads(event.target.value)}
                className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2"
                disabled={busy}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy || password.length < 8}
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            Create protected link
          </button>
        </form>
      )}
      {createdUrl && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 p-3">
          <p className="text-sm font-semibold text-teal-950">
            Save this link now
          </p>
          <input
            readOnly
            aria-label="New protected link"
            value={createdUrl}
            className="mt-2 w-full rounded border border-teal-200 bg-white p-2 text-sm"
            onFocus={(event) => event.currentTarget.select()}
          />
          <button
            type="button"
            onClick={copyLink}
            className="mt-2 rounded border border-teal-700 px-3 py-1.5 text-xs font-semibold text-teal-800"
          >
            Copy link
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-teal-800">
          {message}
        </p>
      )}
      {links.length ? (
        <ul className="space-y-2">
          {links.map((link) => (
            <li
              key={link.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {link.downloads}/{link.maxDownloads} sessions
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Expires {new Date(link.expiresAt).toLocaleString()}
                </p>
              </div>
              {!link.revoked && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => revokeLink(link)}
                  className="rounded border border-error/30 px-3 py-1.5 text-xs font-semibold text-error disabled:opacity-50"
                >
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
          No active protected links.
        </p>
      )}
      {busy && (
        <p role="status" className="text-xs text-slate-500">
          Working…
        </p>
      )}
    </div>
  );
}
