export type UploadDestination = { folderId: string | null; section?: string };
type Uploader = {
  element: () => HTMLElement | null;
  busy: () => boolean;
  upload: (files: File[], destination: UploadDestination) => Promise<void>;
};
const uploaders = new Set<Uploader>();

export function registerWorkspaceUploader(uploader: Uploader) {
  uploaders.add(uploader);
  return () => {
    uploaders.delete(uploader);
  };
}

/** Choose the persistent uploader visible at the current desktop/mobile layout. */
export async function uploadDroppedFiles(
  files: File[],
  destination: UploadDestination,
) {
  const uploader = [...uploaders].find(
    (item) => item.element()?.getClientRects().length,
  );
  if (!uploader) return "unavailable";
  if (uploader.busy()) return "busy";
  await uploader.upload(files, destination);
  return "started";
}
