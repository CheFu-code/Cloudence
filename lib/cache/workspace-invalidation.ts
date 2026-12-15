const sectionsByType: Record<string, string> = { document: 'documents', image: 'images', video: 'media', audio: 'media', other: 'others' };
const sectionPrefix = (section: string) => JSON.stringify(['section', section]).slice(0, -1) + ',';

/** Cosmetic folder updates cannot alter file contents or incoming permissions. */
export const folderMetadataPrefixes = (section: string) => ['bookmarks', 'shared-by-me:', sectionPrefix(section)];

/** New uploads cannot change other sections, existing bookmarks or incoming shares. */
export function uploadQueryPrefixes(types: readonly string[]) {
  const sections = [...new Set(types.map(type => sectionsByType[type]).filter(Boolean))];
  return ['dashboard', 'search:', 'shared-by-me:',
    ...sections.map(sectionPrefix)];
}
