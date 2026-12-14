"use client";

import { Star } from 'lucide-react';
import { useBookmarks } from './BookmarkProvider';

export default function FileStarButton({ file }: { file: CloudenceFile }) {
  const bookmarks = useBookmarks();
  const starred = bookmarks.data?.starred.includes(file.$id) || false;
  return <button type="button" aria-label={`${starred ? 'Unstar' : 'Star'} ${file.name}`} aria-pressed={starred}
    data-ui-sound={starred ? "unstar" : "star"}
    title={bookmarks.error ? 'Saved items unavailable. Open Starred to retry.' : starred ? 'Remove star' : 'Star file'}
    disabled={!bookmarks.data || file.pending || bookmarks.pending.has(`starred:${file.$id}`)}
    onClick={() => bookmarks.toggle('starred', file)}
    className={`flex size-7 shrink-0 items-center justify-center rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600 disabled:opacity-40 ${starred ? 'text-amber-500 hover:bg-amber-50' : 'text-slate-400 hover:bg-slate-100 hover:text-amber-600'}`}>
    <Star className={`size-3.5 ${starred ? 'fill-current' : ''}`} aria-hidden="true" />
  </button>;
}
