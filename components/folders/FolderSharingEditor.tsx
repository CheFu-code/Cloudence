import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useFolderSharing } from "@/hooks/use-folder-sharing";

export default function FolderSharingEditor({ folder, onClose }: { folder: CloudenceFolder; onClose: () => void }) {
  const editor = useFolderSharing(folder, onClose);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent className="max-w-md rounded-2xl">
      <DialogHeader className="text-left">
        <DialogTitle className="truncate">Share {folder.name}</DialogTitle>
        <DialogDescription>Recipients can view and download files you own in this folder. New files you add are included. Files belonging to other people are excluded.</DialogDescription>
      </DialogHeader>
      <form onSubmit={event => { event.preventDefault(); editor.save(); }} className="space-y-4">
        <label className="flex flex-col gap-2 text-xs font-medium text-slate-700">
          People with access
          <textarea value={editor.emails} onChange={event => editor.setEmails(event.target.value)} rows={3} placeholder="name@example.com, another@example.com"
            aria-invalid={Boolean(editor.error)} aria-describedby={editor.error ? "folder-sharing-error" : undefined}
            className="w-full resize-y rounded-lg border border-slate-200 p-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600" />
        </label>
        {editor.error && <p id="folder-sharing-error" role="alert" className="text-xs text-rose-600">{editor.error}</p>}
        <p className="text-xs leading-5 text-slate-500">View-only access. Moving a file out removes folder access; separate file shares remain valid.</p>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {Boolean(folder.sharedWith?.length) && <button type="button" onClick={() => editor.save([])} className="mr-auto rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50">Stop sharing</button>}
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-xs text-slate-600 hover:bg-slate-100">Cancel</button>
          <button type="submit" className="rounded-lg bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800">Save access</button>
        </div>
      </form>
    </DialogContent>
  </Dialog>;
}
