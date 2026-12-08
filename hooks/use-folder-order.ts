"use client";

import { useEffect, useState } from "react";
import { useWorkspaceAccount } from "@/components/WorkspaceCacheProvider";
import { folderOrderKey, moveFolder, orderedFolders, parseFolderOrder } from "@/lib/folder-order";

export function useFolderOrder(section: string, folders: CloudenceFolder[]) {
  const account = useWorkspaceAccount();
  const key = folderOrderKey(account, section);
  const [saved, setSaved] = useState({ key: "", ids: [] as string[] });
  const [error, setError] = useState("");
  useEffect(() => {
    setError("");
    const read = () => {
      try { setSaved({ key, ids: parseFolderOrder(window.localStorage.getItem(key)) }); }
      catch {
        setSaved({ key, ids: [] });
        setError("This browser can't save your folder order.");
      }
    };
    read();
    const sync = (event: StorageEvent) => { if (event.key === key || event.key === null) read(); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);

  const ordered = orderedFolders(folders, saved.key === key ? saved.ids : []);
  const reorder = (active: string, over: string) => {
    if (!account || saved.key !== key) return;
    const current = ordered.map((folder) => folder.id);
    const ids = moveFolder(current, active, over);
    if (ids === current) return;
    setSaved({ key, ids });
    try {
      window.localStorage.setItem(key, JSON.stringify(ids));
      setError("");
    } catch { setError("Folder order changed, but couldn't be saved in this browser."); }
  };

  return { ordered, reorder, error, ready: Boolean(account && saved.key === key) };
}
