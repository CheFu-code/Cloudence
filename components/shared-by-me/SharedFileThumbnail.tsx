"use client";

import Image from "next/image";
import { File, FileAudio, FileImage, FileText, FileVideo } from "lucide-react";
import { useEffect, useState } from "react";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";
import { acquireCachedImagePreview } from "@/lib/cache/image-preview-cache";

const icons: Record<string, typeof File> = {
  image: FileImage,
  document: FileText,
  video: FileVideo,
  audio: FileAudio,
};

export function SharedFileThumbnail({ file }: { file: CloudenceFile }) {
  const account = useWorkspaceAccount();
  const version = file.$updatedAt || "";
  const identity = JSON.stringify([account, file.url, version]);
  const [preview, setPreview] = useState<{ identity: string; url: string }>();
  const Icon = icons[file.type] || File;

  useEffect(() => {
    if (file.type !== "image" || file.extension === "svg") return;
    const lease = acquireCachedImagePreview(account, file.url, version);
    if (!lease) return;
    setPreview({ identity, url: lease.url });
    return () => lease.release();
  }, [account, file.url, file.type, file.extension, version, identity]);

  return (
    <span className="col-start-1 row-start-1 flex size-8 items-center justify-center overflow-hidden rounded-lg bg-slate-50 text-slate-500">
      {preview?.identity === identity ? (
        <Image
          src={preview.url}
          alt=""
          width={32}
          height={32}
          unoptimized
          className="size-8 object-cover"
          onError={() => setPreview(undefined)}
        />
      ) : (
        <Icon className="size-4" aria-hidden="true" />
      )}
    </span>
  );
}
