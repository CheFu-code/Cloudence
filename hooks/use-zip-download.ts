"use client";

import { useRef, useState } from 'react';
import { useWorkspaceAccount } from '@/components/WorkspaceCacheProvider';
import { prepareArchive } from '@/lib/actions/archive.actions';
import { useToast } from './use-toast';

export function useZipDownload() {
  const account = useWorkspaceAccount();
  const lock = useRef(false);
  const [preparing, setPreparing] = useState(false);
  const { toast } = useToast();
  const download = async (input: { fileIds?: string[]; folderId?: string }) => {
    if (lock.current) return;
    lock.current = true;
    setPreparing(true);
    const feedback = toast({ title: 'Preparing ZIP download', description: 'Checking your files…', duration: Infinity });
    try {
      const result = await prepareArchive(account, input);
      if ('error' in result) throw new Error(result.error);
      // Native browser download streams to disk; never fetch a multi-GB Blob into the tab.
      const link = document.createElement('a');
      link.href = result.url;
      link.download = result.name;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
      feedback.update({ title: 'ZIP download requested', description: `${result.name} · ${result.files} ${result.files === 1 ? 'file' : 'files'}. Follow progress in your browser’s downloads.`, duration: 5000 });
    } catch (cause) {
      feedback.update({ title: 'ZIP download failed', description: cause instanceof Error ? cause.message : 'Please try again.', variant: 'destructive', duration: 6000 });
    } finally { lock.current = false; setPreparing(false); }
  };
  return { preparing, download };
}
