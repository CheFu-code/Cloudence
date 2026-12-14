export const FILE_DRAG_TYPE = "application/x-cloudence-files";
type FileDrag = { section: string; ids: string[] };
let current: FileDrag | null = null;

export function startFileDrag(transfer: DataTransfer, drag: FileDrag) {
  current = drag;
  transfer.clearData();
  transfer.setData(FILE_DRAG_TYPE, "selected-files");
  transfer.effectAllowed = "move";
}

/** Trust only this page's live drag, never IDs supplied by a different page. */
export function readFileDrag(transfer: DataTransfer) {
  return Array.from(transfer.types).includes(FILE_DRAG_TYPE) ? current : null;
}

export function endFileDrag() {
  current = null;
}

export function isFileUploadDrag(transfer: DataTransfer | null) {
  return Boolean(
    transfer &&
      Array.from(transfer.types).includes("Files") &&
      !Array.from(transfer.types).includes(FILE_DRAG_TYPE),
  );
}
