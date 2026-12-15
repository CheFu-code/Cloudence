/** Only routes whose views are rendered by the persistent workspace layout. */
export const isCachedWorkspacePath = (path: string) =>
  /^\/(dashboard|documents|images|media|others|starred|shared-with-me|shared-by-me|pinned-folders)$/.test(path);
