export function folderOrderKey(account: string, section: string) {
  return `cloudence.folder-order.v1:${encodeURIComponent(account)}:${section}`;
}

export function parseFolderOrder(value: string | null): string[] {
  try {
    const ids: unknown = JSON.parse(value || "[]");
    return Array.isArray(ids) ? [...new Set(ids.filter((id): id is string => typeof id === "string"))] : [];
  } catch { return []; }
}

export function orderedFolders(folders: CloudenceFolder[], ids: string[]) {
  const positions = new Map(ids.map((id, index) => [id, index]));
  return [...folders].sort((a, b) => {
    const left = positions.get(a.id) ?? Infinity;
    const right = positions.get(b.id) ?? Infinity;
    if (left !== right) return left - right;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }) || a.id.localeCompare(b.id);
  });
}

export function moveFolder(ids: string[], active: string, over: string) {
  const from = ids.indexOf(active);
  const to = ids.indexOf(over);
  if (from < 0 || to < 0 || from === to) return ids;
  const next = [...ids];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
