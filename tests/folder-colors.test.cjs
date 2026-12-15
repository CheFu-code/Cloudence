const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

test('folder color updates immediately patch listings and pinned shortcuts and roll back on failure', async () => {
  const resources = load('lib/cache/workspace-resources.ts');
  const optimistic = load('lib/cache/optimistic-workspace.ts', { './workspace-resources': resources });
  const folder = { id: 'work', name: 'Work', section: 'documents', createdAt: '2026-01-01' };
  const saved = { pinned: ['work'], folders: [folder], starred: [] };
  const listing = { documents: [], total: 0, folders: [folder] };
  let resolve;
  const request = new Promise(done => { resolve = done; });
  let current = saved, page = listing, rolledBack = false;
  const notifications = [];
  const { useFolders } = load('hooks/use-folders.ts', {
    react: { useState: initial => [initial, () => {}], useRef: current => ({ current }) },
    'next/navigation': { useRouter: () => ({}), useSearchParams: () => new URLSearchParams() },
    '@/lib/actions/file.actions': { saveFolder: () => request },
    '@/hooks/use-toast': { useToast: () => ({ toast: value => notifications.push(value) }) },
    '@/lib/folder-view': { folderHref: () => '' },
    '@/lib/cache/optimistic-workspace': optimistic,
    '@/lib/cache/browser-workspace': { beginWorkspaceMutation: patch => {
      current = patch('bookmarks', saved, true);
      page = patch(JSON.stringify(['section', 'documents', '', '', 0]), listing, true);
      return { commit() {}, rollback() { current = saved; page = listing; rolledBack = true; } };
    } },
  });
  const editor = useFolders('documents');
  const operation = editor.setColor(folder, '#7c3aed');
  assert.equal(current.folders[0].color, '#7c3aed');
  assert.equal(page.folders[0].color, '#7c3aed');
  assert.equal(folder.color, undefined);
  resolve({ error: 'Network unavailable' });
  await operation;
  assert.equal(rolledBack, true);
  assert.equal(current, saved);
  assert.equal(page, listing);
  assert.equal(notifications[0].variant, 'destructive');
  assert.match(notifications[0].description, /previous color was restored/);
});
