const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');
const resources = load('lib/cache/workspace-resources.ts');
const { activeReceivedFiles, isSharedWithMeListing } = load('lib/shared-with-me.ts', { './cache/workspace-resources': resources });

test('cached incoming shares exclude owned, expired and malformed expiry records', () => {
  const base = { $id: 'shared', name: 'Notes', isOwner: false, url: '', size: 1, users: [], owner: { id: 'owner', fullName: 'Owner' }, $createdAt: '2026-01-01' };
  const rows = [base, { ...base, $id: 'owned', isOwner: true }, { ...base, $id: 'expired', shareExpiresAt: '2000-01-01' }, { ...base, $id: 'invalid', shareExpiresAt: 'invalid' }];
  assert.deepEqual(activeReceivedFiles(rows).map(file => file.$id), ['shared']);
  assert.equal(isSharedWithMeListing({ documents: [base], folders: [], total: 1, sharedFolders: [], nextCursor: 'file-100' }), true);
  assert.equal(isSharedWithMeListing({ documents: [base], folders: [], total: 1, sharedFolders: [], nextCursor: '../bad' }), false);
});

test('failed folder sharing restores cached permissions and reports the failure', async () => {
  let resolve;
  const request = new Promise(done => { resolve = done; });
  const folder = { id: 'project', name: 'Project', section: 'documents', createdAt: '2026-01-01', sharedWith: ['old@example.test'] };
  const saved = { total: 0, documents: [], folders: [folder] };
  let cached = saved, closed = false;
  const notifications = [];
  const optimistic = load('lib/cache/optimistic-workspace.ts', { './workspace-resources': resources });
  const { useFolderSharing } = load('hooks/use-folder-sharing.ts', {
    react: { useState: initial => [initial, () => {}], useRef: value => ({ current: value }) },
    '@/lib/actions/file.actions': { updateFolderSharing: () => request },
    '@/lib/cache/optimistic-workspace': optimistic,
    '@/lib/cache/browser-workspace': { beginWorkspaceMutation: patch => {
      cached = patch(JSON.stringify(['section', 'documents', '', 'root', 0]), saved, true);
      return { commit() {}, rollback() { cached = saved; } };
    } },
    './use-toast': { useToast: () => ({ toast: value => notifications.push(value) }) },
  });
  const operation = useFolderSharing(folder, () => { closed = true; }).save(['new@example.test']);
  assert.equal(closed, true);
  assert.deepEqual(cached.folders[0].sharedWith, ['new@example.test']);
  assert.deepEqual(folder.sharedWith, ['old@example.test']);
  resolve({ error: 'Network unavailable' });
  await operation;
  assert.equal(cached, saved);
  assert.equal(notifications[0].variant, 'destructive');
  assert.match(notifications[0].description, /Previous permissions were restored/);
});
