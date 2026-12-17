export type PreviewFile = Pick<CloudenceFile, "$id" | "name" | "url" | "extension"> & {
  type: string;
  size?: number;
  $updatedAt?: string;
};

export type PreviewRequest = {
  file: PreviewFile;
  actionsFile?: CloudenceFile;
  page?: number;
};

// Use dedicated renderers, never execute or embed uploaded HTML/SVG documents.
export function filePreviewKind(extension: string) {
  const ext = extension.toLowerCase();
  if (["jpg", "jpeg", "png", "webp", "gif", "avif", "bmp", "ico"].includes(ext)) return "image";
  if (ext === "pdf") return "pdf";
  if (["mp4", "webm", "mov", "m4v", "ogv", "mkv", "avi", "3gp"].includes(ext)) return "video";
  if (["mp3", "wav", "ogg", "aac", "flac", "m4a", "opus"].includes(ext)) return "audio";
  if (["txt", "csv", "md", "json", "log"].includes(ext)) return "text";
  return "unsupported";
}

export const MAX_PREVIEW_PDF_BYTES = 100 * 1024 ** 2;
export const MAX_PREVIEW_TEXT_BYTES = 1024 ** 2;

export function previewPage(page: number | undefined, count: number) {
  return Math.max(1, Math.min(count, Number.isFinite(page) ? Math.floor(page!) : 1));
}

export const previewZoom = (zoom: number) => Math.max(0.5, Math.min(3, Math.round(zoom * 100) / 100));
