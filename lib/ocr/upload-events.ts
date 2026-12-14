import type { IndexableFile } from "./types";
import { supportsContentIndex } from "./types";

const EVENT = "cloudence:index-upload";
export function indexUploadedFile(file: CloudenceFile) {
  const input = {
    id: file.$id,
    name: file.name,
    extension: file.extension,
    size: file.size,
  };
  if (file.isOwner !== false && supportsContentIndex(input))
    window.dispatchEvent(new CustomEvent(EVENT, { detail: input }));
}
export function subscribeIndexUploads(listener: (file: IndexableFile) => void) {
  const handler = (event: Event) =>
    listener((event as CustomEvent<IndexableFile>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
