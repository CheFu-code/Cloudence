const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');
const resources = load('lib/cache/workspace-resources.ts');
const { changeBookmark, isBookmarks } = load('lib/bookmarks.ts', { './cache/workspace-resources': resources });
const optimistic = load('lib/cache/optimistic-workspace.ts', { './workspace-resources': resources });

test('bookmark changes preserve unrelated stars and pins and update all cached starred copies', () => {
  const file = { $id: 'a', name: 'A.pdf', url: '', size: 12, users: [], owner: {}, $createdAt: '2026-01-01' };
  const state = { starred: ['b'], pinned: ['work'], folders: [{ id: 'work', name: 'Work', section: 'documents', createdAt: '2026-01-01' }] };
  const add = changeBookmark('starred', 'a', true, file);
  assert.deepEqual(add('bookmarks', state).starred, ['a', 'b']);
  assert.deepEqual(add('bookmarks', state).pinned, ['work']);
  const page = { total: 0, documents: [], folders: [] };
  assert.equal(add('starred:0', page).documents[0].$id, 'a');
  assert.equal(add('starred:100', page).documents.length, 0);
  const remove = changeBookmark('starred', 'a', false, file);
  assert.equal(remove('starred:0', add('starred:0', page)).documents.length, 0);
  assert.deepEqual(state.starred, ['b']); // Original confirmed data remains available for rollback.
  assert.equal(isBookmarks(state), true);
});

test('pinned shortcuts follow optimistic folder renames and deletion without changing stars', () => {
  const folder = { id: 'work', name: 'Work', section: 'documents', createdAt: '2026-01-01' };
  const saved = { starred: ['a'], pinned: ['work'], folders: [folder] };
  const rename = optimistic.changeWorkspaceFolder('documents', 'work', { ...folder, name: 'Invoices' });
  assert.equal(rename('bookmarks', saved, true).folders[0].name, 'Invoices');
  const remove = optimistic.changeWorkspaceFolder('documents', 'work');
  assert.deepEqual(remove('bookmarks', saved, true).pinned, []);
  assert.deepEqual(remove('bookmarks', saved, true).starred, ['a']);
  assert.equal(saved.folders[0].name, 'Work');
});

test('failed star saves roll back only their own change while a concurrent pin succeeds', () => {
  const cache = load('lib/cache/browser-workspace.ts', { './workspace-storage': {
    clearStored() {}, prepareStoredAccount() {}, readStored: () => null, writeStored() {}, updateStored: () => [],
    storageKey: (account, key) => `${account}:${key}`, safeMetadata: value => value,
  } });
  cache.activateWorkspace('alice');
  cache.hydrateWorkspace('alice', 'bookmarks', isBookmarks, { starred: [], pinned: [], folders: [] });
  const star = cache.beginWorkspaceMutation(changeBookmark('starred', 'a', true, { $id: 'a' }), ['file:a']);
  const pin = cache.beginWorkspaceMutation(changeBookmark('pinned', 'work', true, { id: 'work', name: 'Work', section: 'documents' }), ['folders:documents']);
  assert.deepEqual(cache.workspaceSnapshot('alice', 'bookmarks').data.starred, ['a']);
  assert.deepEqual(cache.workspaceSnapshot('alice', 'bookmarks').data.pinned, ['work']);
  assert.equal(cache.beginWorkspaceMutation(() => {}, ['file:a']), null);
  star.rollback();
  pin.commit();
  const saved = cache.workspaceSnapshot('alice', 'bookmarks').data;
  assert.deepEqual(saved.starred, []);
  assert.deepEqual(saved.pinned, ['work']);
  assert.equal(saved.folders[0].name, 'Work');
  assert.equal(cache.workspaceSnapshot('bob', 'bookmarks').data, undefined);
});
