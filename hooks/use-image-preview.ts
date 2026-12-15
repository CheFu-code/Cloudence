"use client";

import { useEffect, useState } from 'react';
import { useWorkspaceAccount } from '@/components/WorkspaceCacheProvider';
import { acquireImagePreview, peekImagePreview, removeImagePreview } from '@/lib/cache/image-preview-cache';

export function useImagePreview(src: string, version: string, open: boolean) {
  const account = useWorkspaceAccount();
  const identity = JSON.stringify([account, src, version]);
  const [result, setResult] = useState<{ identity: string; url?: string; failed?: boolean }>();
  useEffect(() => {
    if (!open) { setResult(undefined); return; }
    let active = true;
    let lease: ReturnType<typeof acquireImagePreview> | undefined;
    try {
      lease = acquireImagePreview(account, src, version);
      lease.ready.then(url => { if (active) setResult({ identity, url }); })
        .catch(() => { if (active) setResult({ identity, failed: true }); });
    } catch { setResult({ identity, failed: true }); }
    return () => { active = false; lease?.release(); };
  }, [account, src, version, identity, open]);

  const current = result?.identity === identity ? result : undefined;
  return {
    url: open ? peekImagePreview(account, src, version) || current?.url : undefined,
    failed: current?.failed || false,
    fail: () => { removeImagePreview(account, src, version); setResult({ identity, failed: true }); },
  };
}
