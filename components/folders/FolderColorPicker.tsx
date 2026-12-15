import { Check, Folder, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FOLDER_COLORS, folderColor } from "@/lib/folder-colors";

export default function FolderColorPicker({ folder, onSelect, onClose }: {
  folder: CloudenceFolder;
  onSelect: (color: string | null) => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-w-xs rounded-2xl">
        <DialogHeader className="text-left">
          <DialogTitle>Folder color</DialogTitle>
          <DialogDescription className="truncate">Choose a color for {folder.name}.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Folder colors">
          {FOLDER_COLORS.map(color => {
            const selected = Boolean(folder.color) && folderColor(folder.color) === color.value;
            return (
              <button key={color.value} type="button" aria-label={color.name} aria-pressed={selected}
                data-ui-sound="select" onClick={() => onSelect(color.value)}
                className="relative flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border border-slate-200 text-xs text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 aria-pressed:border-teal-500 aria-pressed:bg-teal-50">
                <Folder className="size-6" style={{ color: color.value, fill: `${color.value}22` }} aria-hidden="true" />
                {color.name}
                {selected && <Check className="absolute right-1.5 top-1.5 size-3 text-teal-700" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => onSelect(null)}
          className="flex min-h-10 items-center justify-center gap-2 rounded-lg text-xs text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
          <RotateCcw className="size-3.5" aria-hidden="true" />Reset to default
        </button>
      </DialogContent>
    </Dialog>
  );
}
