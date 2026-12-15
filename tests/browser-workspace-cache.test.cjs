const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');
const resources = load('lib/cache/workspace-resources.ts');
const optimistic = load('lib/cache/optimistic-workspace.ts', { './workspace-resources': resources });
const section = (folder = 'root', search = '') => JSON.stringify(['section', 'documents', search, folder, 0]);
const file = (id, name = `${id}.pdf`, folderId = null) => ({ $id: id, name, folderId, size: 100, type: 'document', extension: 'pdf',
  url: `https://api.chefu.co.za/cloudence/files/${id}/content`, users: [], owner: { id: 'alice', fullName: 'Alice', email: 'alice@example.com' },
  isOwner: true, $createdAt: '2026-01-01T00:00:00Z', $updatedAt: '2026-01-01T00:00:00Z' });
const listing = (documents, folders = []) => ({ total: documents.length, documents, folders });

function harness(t) {
  const previous = ['window', 'navigator'].map((name) => [name, Object.getOwnPropertyDescriptor(global, name)]);
  class Storage {
    getItem(key) { return this[key] ?? null; }
    setItem(key, value) { this[key] = String(value); }
    removeItem(key) { delete this[key]; }
  }
  const redirects = [];
  Object.defineProperty(global, 'window', { configurable: true, value: {
    sessionStorage: new Storage(), location: { assign: (url) => redirects.push(url) },
  } });
  Object.defineProperty(global, 'navigator', { configurable: true, value: { onLine: true } });
  t.after(() => previous.forEach(([name, descriptor]) => {
    if (descriptor) Object.defineProperty(global, name, descriptor);
    else delete global[name];
  }));
  const storage = load('lib/cache/workspace-storage.ts');
  const previewInvalidations = [];
  const createStore = () => load('lib/cache/browser-workspace.ts', { './workspace-storage': storage,
    './image-preview-cache': { activateImagePreviewCache() {}, clearImagePreviews() {}, invalidateImagePreviews: resources => previewInvalidations.push(resources) },
  });
  const cache = createStore();
  cache.activateWorkspace('alice');
  return { cache, storage, redirects, createStore, previewInvalidations };
}

test('browser cache deduplicates navigation reads, restores immediately, and revalidates on a full reload', async (t) => {
  const { cache, createStore } = harness(t);
  let calls = 0;
  let resolve;
  const loader = () => { calls++; return new Promise((done) => { resolve = done; }); };
  const first = cache.loadWorkspace('alice', 'documents', loader);
  const second = cache.loadWorkspace('alice', 'documents', loader);
  assert.equal(first, second);
  await Promise.resolve();
  resolve({ value: 1 });
  await first;
  await cache.loadWorkspace('alice', 'documents', loader);
  assert.equal(calls, 1);
  const restored = createStore();
  restored.activateWorkspace('alice');
  restored.hydrateWorkspace('alice', 'documents', (value) => value?.value === 1);
  assert.deepEqual(restored.workspaceSnapshot('alice', 'documents').data, { value: 1 });
  assert.equal(restored.workspaceSnapshot('alice', 'documents').cachedAt, 0);
  await restored.loadWorkspace('alice', 'documents', async () => { calls++; return { value: 2 }; });
  assert.equal(calls, 2);
  assert.equal(restored.workspaceSnapshot('alice', 'documents').data.value, 2);
  assert.equal(restored.workspaceSnapshot('bob', 'documents').data, undefined);
});

test('stale data stays visible during refresh and network failures; offline reads do not call the API', async (t) => {
  const { cache } = harness(t);
  let now = 1_000_000;
  t.mock.method(Date, 'now', () => now);
  await cache.loadWorkspace('alice', 'documents', async () => ({ value: 1 }));
  now += 61_000;
  let reject;
  const request = cache.loadWorkspace('alice', 'documents', () => new Promise((_resolve, fail) => { reject = fail; }), true);
  assert.equal(cache.workspaceSnapshot('alice', 'documents').data.value, 1);
  assert.equal(cache.workspaceSnapshot('alice', 'documents').refreshing, true);
  await Promise.resolve();
  reject(new Error('Network unavailable'));
  await request;
  assert.equal(cache.workspaceSnapshot('alice', 'documents').data.value, 1);
  assert.equal(cache.workspaceSnapshot('alice', 'documents').error, 'Network unavailable');
  navigator.onLine = false;
  await cache.loadWorkspace('alice', 'documents', () => { throw new Error('Must not fetch offline'); }, true);
  assert.equal(cache.workspaceSnapshot('alice', 'documents').data.value, 1);
  navigator.onLine = true;
  await cache.loadWorkspace('alice', 'documents', async () => ({ value: 2 }));
  assert.equal(cache.workspaceSnapshot('alice', 'documents').data.value, 2);
});

test('navigation keeps confirmed memory data until explicitly invalidated, even after a long session', async t => {
  const { cache } = harness(t);
  let now = 1_000_000;
  t.mock.method(Date, 'now', () => now);
  let reads = 0;
  const loader = async () => ({ value: ++reads });
  await cache.loadWorkspace('alice', 'documents', loader);
  now += 24 * 60 * 60_000;
  await cache.loadWorkspace('alice', 'documents', loader);
  assert.equal(reads, 1);
  cache.invalidateBrowserWorkspace();
  await cache.loadWorkspace('alice', 'documents', loader);
  assert.equal(reads, 2);
});

test('partial bulk deletion restores only failed files across cached copies', async t => {
  const { cache } = harness(t);
  const one = file('one'), two = file('two');
  await cache.loadWorkspace('alice', section(), async () => listing([one, two]));
  const edit = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([one, two].map(file => ({ file, remove: true }))), ['file:one', 'file:two']);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents.length, 0);
  edit.commit(optimistic.changeWorkspaceFiles([{ file: one, remove: true }]));
  assert.deepEqual(cache.workspaceSnapshot('alice', section()).data.documents.map(item => item.$id), ['two']);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].pending, undefined);
});

test('renames update cached search matches and leave unrelated listings untouched', async t => {
  const { cache } = harness(t);
  const one = file('one');
  const key = 'search:' + JSON.stringify({ types: ['document'], searchText: 'one', limit: 5 });
  const unrelated = listing([{ ...file('photo'), type: 'image' }]);
  await cache.loadWorkspace('alice', key, async () => listing([one]));
  const patch = optimistic.changeWorkspaceFiles([{ file: one, changes: { name: 'one updated.pdf' } }]);
  assert.equal(patch(section('images'), unrelated, true), unrelated);
  const edit = cache.beginWorkspaceMutation(patch, ['file:one']);
  assert.equal(cache.workspaceSnapshot('alice', key).data.documents[0].name, 'one updated.pdf');
  edit.commit();
  const leaving = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: one, changes: { name: 'report.pdf' } }]), ['file:one']);
  assert.equal(cache.workspaceSnapshot('alice', key).data.documents.length, 0);
  leaving.rollback();
  assert.equal(cache.workspaceSnapshot('alice', key).data.documents[0].name, 'one updated.pdf');
});

test('mutations invalidate persisted results and prevent an earlier response from overwriting fresh data', async (t) => {
  const { cache, storage } = harness(t);
  await cache.loadWorkspace('alice', 'documents', async () => ({ value: 1 }));
  let resolve;
  const old = cache.loadWorkspace('alice', 'documents', () => new Promise((done) => { resolve = done; }), true);
  await Promise.resolve();
  cache.invalidateBrowserWorkspace();
  assert.equal(storage.readStored('alice', 'documents'), null);
  await cache.loadWorkspace('alice', 'documents', async () => ({ value: 3 }));
  resolve({ value: 2 });
  await old;
  assert.equal(cache.workspaceSnapshot('alice', 'documents').data.value, 3);
});

test('manual refresh queues behind an existing read and still fetches fresh data', async (t) => {
  const { cache } = harness(t);
  let resolve;
  const old = cache.loadWorkspace('alice', 'documents', () => new Promise((done) => { resolve = done; }));
  await Promise.resolve();
  let forcedCalls = 0;
  const refresh = cache.loadWorkspace('alice', 'documents', async () => { forcedCalls++; return { value: 2 }; }, true);
  resolve({ value: 1 });
  await Promise.all([old, refresh]);
  assert.equal(forcedCalls, 1);
  assert.equal(cache.workspaceSnapshot('alice', 'documents').data.value, 2);
});

test('logout and account switching clear storage and reject late account responses', async (t) => {
  const { cache, storage } = harness(t);
  let resolve;
  const old = cache.loadWorkspace('alice', 'documents', () => new Promise((done) => { resolve = done; }));
  await Promise.resolve();
  cache.activateWorkspace('bob');
  await cache.loadWorkspace('bob', 'documents', async () => ({ value: 'bob' }));
  resolve({ value: 'alice' });
  await old;
  assert.equal(cache.workspaceSnapshot('alice', 'documents').data, undefined);
  assert.equal(storage.readStored('alice', 'documents'), null);
  cache.clearBrowserWorkspace();
  assert.equal(storage.readStored('bob', 'documents'), null);
  assert.equal(cache.workspaceSnapshot('bob', 'documents').data, undefined);
});

test('permission failures remove cached listings and expired sessions clear the workspace', async (t) => {
  const { cache, storage, redirects } = harness(t);
  await cache.loadWorkspace('alice', 'documents', async () => ({ value: 1 }));
  await cache.loadWorkspace('alice', 'documents', async () => { throw Object.assign(new Error('Access removed'), { status: 403 }); }, true);
  assert.equal(cache.workspaceSnapshot('alice', 'documents').data, undefined);
  assert.equal(storage.readStored('alice', 'documents'), null);
  await cache.loadWorkspace('alice', 'documents', async () => { throw Object.assign(new Error('Signed out'), { status: 401 }); }, true);
  assert.deepEqual(redirects, ['/sign-in']);
});

test('storage preserves only authenticated file URLs and never persists signed links', (t) => {
  const { storage } = harness(t);
  const safe = storage.safeMetadata({
    documents: [
      { url: 'https://api.chefu.co.za/cloudence/files/one/content?token=private', signedUrl: 'secret', downloadUrl: 'secret' },
      { url: 'https://files.chefu.co.za/cloudence/files/two/content?download=1', token: 'secret', password: 'secret' },
      { url: 'https://evil.example/cloudence/files/three/content' },
      { url: 'https://files.chefu.co.za.evil.example/cloudence/files/four/content' },
      { url: 'https://files.chefu.co.za/not-cloudence/five/content' },
      { url: 'http://files.chefu.co.za/cloudence/files/six/content' },
    ],
  });
  assert.equal(safe.documents[0].url, 'https://api.chefu.co.za/cloudence/files/one/content');
  assert.equal(safe.documents[0].signedUrl, undefined);
  assert.equal(safe.documents[0].downloadUrl, undefined);
  assert.equal(safe.documents[1].url, 'https://files.chefu.co.za/cloudence/files/two/content');
  assert.equal(safe.documents[1].token, undefined);
  assert.equal(safe.documents[1].password, undefined);
  assert.equal(safe.documents[2].url, '');
  assert.equal(safe.documents[3].url, '');
  assert.equal(safe.documents[4].url, '');
  assert.equal(safe.documents[5].url, '');
  storage.writeStored('alice', 'files', safe, Date.now() - storage.MAX_CACHE_AGE - 1);
  assert.equal(storage.readStored('alice', 'files'), null);
  window.sessionStorage.setItem(storage.storageKey('alice', 'files'), '{broken');
  assert.equal(storage.readStored('alice', 'files'), null);
});

test('optimistic rename is immediate across cached views and rollback preserves another committed change', async (t) => {
  const { cache, storage } = harness(t);
  const one = file('one'); const two = file('two');
  await cache.loadWorkspace('alice', section(), async () => listing([one, two]));
  const first = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: one, changes: { name: 'renamed.pdf' } }]), ['file:one']);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents.find((item) => item.$id === 'one').name, 'renamed.pdf');
  assert.equal(cache.workspaceSnapshot('alice', section()).saving, 1);
  assert.equal(storage.readStored('alice', section()).data.documents[0].name, 'one.pdf', 'persist the last confirmed value, never a pending overlay');
  assert.equal(cache.beginWorkspaceMutation(() => { throw new Error('must not apply'); }, ['file:one']), null, 'the same entity cannot race itself');
  const second = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: two, changes: { name: 'saved.pdf' } }]), ['file:two']);
  second.commit();
  first.rollback();
  const state = cache.workspaceSnapshot('alice', section());
  assert.equal(state.data.documents.find((item) => item.$id === 'one').name, 'one.pdf');
  assert.equal(state.data.documents.find((item) => item.$id === 'two').name, 'saved.pdf');
  assert.equal(state.saving, 0);
  assert.ok(state.data.documents.every((item) => !item.pending));
  assert.equal(storage.readStored('alice', section()).data.documents[1].name, 'saved.pdf', 'another committed edit survives restoration');
});

test('in-flight reads cannot undo an edit; reads during a save keep its overlay and cannot overwrite settlement', async (t) => {
  const { cache } = harness(t);
  const one = file('one');
  await cache.loadWorkspace('alice', section(), async () => listing([one]));
  let resolveOld;
  const oldRead = cache.loadWorkspace('alice', section(), () => new Promise((resolve) => { resolveOld = resolve; }), true);
  await Promise.resolve();
  const edit = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: one, changes: { name: 'fast.pdf' } }]), ['file:one']);
  resolveOld(listing([one]));
  await oldRead;
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].name, 'fast.pdf');
  await cache.loadWorkspace('alice', section(), async () => listing([one]), true);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].name, 'fast.pdf');
  let resolveLate;
  const late = cache.loadWorkspace('alice', section(), () => new Promise((resolve) => { resolveLate = resolve; }), true);
  await Promise.resolve();
  edit.commit();
  resolveLate(listing([one]));
  await late;
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].name, 'fast.pdf');
});

test('moves update cached folders, search membership and recent files; failures restore all views', async (t) => {
  const { cache } = harness(t);
  const one = file('one');
  await cache.loadWorkspace('alice', section(), async () => listing([one]));
  await cache.loadWorkspace('alice', section('work'), async () => listing([]));
  await cache.loadWorkspace('alice', section('root', 'one'), async () => listing([one]));
  const move = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: one, changes: { folderId: 'work', name: 'report.pdf' } }]), ['file:one']);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].folderId, 'work');
  assert.equal(cache.workspaceSnapshot('alice', section('work')).data.documents[0].$id, 'one');
  assert.equal(cache.workspaceSnapshot('alice', section('root', 'one')).data.documents.length, 0);
  move.rollback();
  assert.equal(cache.workspaceSnapshot('alice', section('work')).data.documents.length, 0);
  assert.equal(cache.workspaceSnapshot('alice', section('root', 'one')).data.documents[0].name, 'one.pdf');
});

test('temporary folders reconcile to server IDs and deleting a folder returns files without losing rollback data', async (t) => {
  const { cache } = harness(t);
  const folder = { id: 'work', name: 'Work', section: 'documents', createdAt: '2026-01-01T00:00:00Z' };
  await cache.loadWorkspace('alice', section(), async () => listing([file('one', 'one.pdf', 'work')], [folder]));
  const draft = { ...folder, id: 'pending-new', name: 'New' };
  const create = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFolder('documents', draft.id, draft), ['folders:documents']);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.folders[1].pending, true);
  create.commit(optimistic.changeWorkspaceFolder('documents', draft.id, { ...draft, id: 'real-id' }));
  assert.deepEqual(cache.workspaceSnapshot('alice', section()).data.folders.map((item) => item.id), ['work', 'real-id']);
  const remove = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFolder('documents', folder.id), ['folders:documents']);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].folderId, null);
  remove.rollback();
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].folderId, 'work');
  assert.ok(cache.workspaceSnapshot('alice', section()).data.folders.some((item) => item.id === 'work'));
});

test('pending uploads reconcile without duplicates and an account switch discards outstanding transactions', async (t) => {
  const { cache, storage } = harness(t);
  const draft = file('upload-one'); const saved = file('server-one');
  await cache.loadWorkspace('alice', section(), async () => listing([]));
  const upload = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: draft, insert: true }]), ['upload:one']);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].pending, true);
  upload.commit(optimistic.changeWorkspaceFiles([{ file: draft, remove: true }, { file: saved, insert: true }]));
  assert.deepEqual(cache.workspaceSnapshot('alice', section()).data.documents.map((item) => item.$id), ['server-one']);
  const edit = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: saved, remove: true }]), ['file:server-one']);
  cache.activateWorkspace('bob');
  edit.rollback(); upload.commit();
  assert.equal(cache.workspaceSnapshot('alice', section()).data, undefined);
  assert.equal(storage.readStored('alice', section()), null);
});

test('the first client snapshot restores saved data before effects without notifying during render', async t => {
  const { cache, createStore } = harness(t);
  await cache.loadWorkspace('alice', section(), async () => listing([file('one')]));
  const restored = createStore();
  restored.activateWorkspace('alice');
  let notifications = 0;
  restored.subscribeWorkspace(() => notifications++);
  const snapshot = restored.workspaceSnapshot('alice', section(), resources.isListing);
  assert.equal(snapshot.data.documents[0].$id, 'one');
  assert.equal(snapshot.cachedAt, 0, 'restored data still needs a background check');
  assert.equal(notifications, 0, 'snapshot reads must not trigger React updates during render');
  assert.equal(restored.workspaceSnapshot('alice', section(), resources.isListing), snapshot, 'snapshot identity must remain stable');
});

test('editing documents preserves unrelated saved pages and their in-flight refresh', async t => {
  const { cache, storage } = harness(t);
  const documents = section();
  const images = JSON.stringify(['section', 'images', '', 'root', 0]);
  const photo = { ...file('photo'), type: 'image' };
  await cache.loadWorkspace('alice', documents, async () => listing([file('one')]));
  await cache.loadWorkspace('alice', images, async () => listing([photo]));
  let resolve;
  const refresh = cache.loadWorkspace('alice', images, () => new Promise(done => { resolve = done; }), true);
  await Promise.resolve();
  const rename = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: file('one'), changes: { name: 'updated.pdf' } }]), ['file:one']);
  assert.equal(storage.readStored('alice', images).data.documents[0].$id, 'photo');
  rename.commit();
  let reads = 0;
  await cache.loadWorkspace('alice', documents, async () => { reads++; return listing([file('one', 'updated.pdf')]); });
  resolve(listing([{ ...photo, name: 'current.jpg' }]));
  await refresh;
  await cache.loadWorkspace('alice', images, async () => { reads++; return listing([]); });
  assert.equal(reads, 1, 'only the changed document listing revalidates');
  assert.equal(cache.workspaceSnapshot('alice', images).data.documents[0].name, 'current.jpg', 'an unrelated response remains valid');
  assert.equal(storage.readStored('alice', documents).data.documents[0].name, 'updated.pdf');
});

test('committed changes also patch saved pages evicted from memory', async t => {
  const { cache, storage, createStore } = harness(t);
  const key = section();
  await cache.loadWorkspace('alice', key, async () => listing([file('one')]));
  // Memory evicts by use; preserve this page in session storage to simulate a
  // browser restoring a saved view that is no longer among the live entries.
  const saved = storage.readStored('alice', key);
  for (let i = 0; i < 101; i++) await cache.loadWorkspace('alice', `page:${i}`, async () => ({ value: i }));
  storage.removeStored('alice', 'page:100');
  storage.writeStored('alice', key, saved.data, saved.cachedAt);
  assert.equal(cache.workspaceSnapshot('alice', key).data, undefined);
  const edit = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: file('one'), changes: { name: 'saved-name.pdf' } }]), ['file:one']);
  edit.commit();
  const restored = createStore(); restored.activateWorkspace('alice');
  assert.equal(restored.workspaceSnapshot('alice', key, resources.isListing).data.documents[0].name, 'saved-name.pdf');
});

test('a confirmed no-write result can restore cached data without a follow-up API read', async t => {
  const { cache } = harness(t);
  let reads = 0;
  const original = file('one');
  const read = async () => { reads++; return listing([original]); };
  await cache.loadWorkspace('alice', section(), read);
  const edit = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: original, changes: { name: 'draft.pdf' } }]), ['file:one']);
  edit.rollback({ revalidate: false });
  await cache.loadWorkspace('alice', section(), read);
  assert.equal(reads, 1);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].name, 'one.pdf');
});

test('uncertain failed writes still reconcile in case the server committed before the response was lost', async t => {
  const { cache } = harness(t);
  const original = file('one');
  await cache.loadWorkspace('alice', section(), async () => listing([original]));
  const edit = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: original, changes: { name: 'committed.pdf' } }]), ['file:one']);
  edit.rollback();
  assert.equal(cache.workspaceSnapshot('alice', section()).cachedAt, 0);
  let reads = 0;
  await cache.loadWorkspace('alice', section(), async () => { reads++; return listing([file('one', 'committed.pdf')]); });
  assert.equal(reads, 1);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].name, 'committed.pdf');
});

test('uploads defer reads until one scoped batch invalidation; unrelated pages and saved data remain fresh', async t => {
  const { cache, storage } = harness(t);
  const prefixes = load('lib/cache/workspace-invalidation.ts').uploadQueryPrefixes(['document']);
  const images = JSON.stringify(['section', 'images', '', 'root', 0]);
  await cache.loadWorkspace('alice', section(), async () => listing([]));
  await cache.loadWorkspace('alice', images, async () => listing([{ ...file('photo'), type: 'image' }]));
  await cache.loadWorkspace('alice', 'bookmarks', async () => ({ starred: [], pinned: [], folders: [] }));
  let reads = 0;
  for (const id of ['one', 'two']) {
    const upload = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFiles([{ file: file(id), insert: true }]), [`upload:${id}`]);
    upload.commit(undefined, { revalidate: false, broadcast: false });
    await cache.loadWorkspace('alice', section(), async () => { reads++; return listing([]); });
  }
  assert.equal(reads, 0);
  cache.invalidateWorkspaceQueries(prefixes);
  assert.equal(storage.readStored('alice', section()), null);
  assert.ok(storage.readStored('alice', images));
  await cache.loadWorkspace('alice', section(), async () => { reads++; return listing([file('one'), file('two')]); });
  for (const key of [images, 'bookmarks']) await cache.loadWorkspace('alice', key, async () => { throw new Error('Unrelated query fetched'); });
  assert.equal(reads, 1);
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents.length, 2);
});

test('confirmed bookmark IDs avoid a repeat read while uncertain starred pagination revalidates', async t => {
  const { cache, previewInvalidations } = harness(t);
  const { changeBookmark } = load('lib/bookmarks.ts', { './cache/workspace-resources': resources });
  await cache.loadWorkspace('alice', 'bookmarks', async () => ({ starred: [], pinned: [], folders: [] }));
  await cache.loadWorkspace('alice', 'starred:0', async () => listing([]));
  const edit = cache.beginWorkspaceMutation(changeBookmark('starred', 'one', true, file('one')), ['file:one']);
  edit.commit(undefined, { revalidate: key => key !== 'bookmarks', invalidatePreviews: false, prefixes: ['bookmarks', 'starred:'] });
  let reads = 0;
  await cache.loadWorkspace('alice', 'bookmarks', async () => { throw new Error('Already confirmed'); });
  await cache.loadWorkspace('alice', 'starred:0', async () => { reads++; return listing([file('one')]); });
  assert.equal(reads, 1);
  assert.deepEqual(cache.workspaceSnapshot('alice', 'bookmarks').data.starred, ['one']);
  assert.deepEqual(previewInvalidations, [], 'personal bookmarks do not change private image content or authorization');
});

test('scoped invalidation rejects late responses without discarding another pending family', async t => {
  const { cache } = harness(t);
  let finishDocs, finishImages;
  const images = JSON.stringify(['section', 'images', '', 'root', 0]);
  const docs = cache.loadWorkspace('alice', section(), () => new Promise(resolve => { finishDocs = resolve; }));
  const photos = cache.loadWorkspace('alice', images, () => new Promise(resolve => { finishImages = resolve; }));
  await Promise.resolve();
  cache.invalidateWorkspaceQueries(load('lib/cache/workspace-invalidation.ts').uploadQueryPrefixes(['document']));
  finishDocs(listing([file('old')])); finishImages(listing([{ ...file('photo'), type: 'image' }]));
  await Promise.all([docs, photos]);
  assert.equal(cache.workspaceSnapshot('alice', section()).data, undefined);
  assert.equal(cache.workspaceSnapshot('alice', images).data.documents[0].$id, 'photo');
  await cache.loadWorkspace('alice', section(), async () => listing([file('new')]));
  assert.equal(cache.workspaceSnapshot('alice', section()).data.documents[0].$id, 'new');
});

test('query-family broadcasts preserve unrelated tabs data and ignore other accounts', async t => {
  const original = Object.getOwnPropertyDescriptor(global, 'BroadcastChannel');
  const channels = [];
  global.BroadcastChannel = class {
    constructor() { channels.push(this); }
    postMessage(data) { for (const peer of channels) if (peer !== this) peer.onmessage?.({ data }); }
    close() {}
  };
  t.after(() => original ? Object.defineProperty(global, 'BroadcastChannel', original) : delete global.BroadcastChannel);
  const { cache, createStore } = harness(t);
  const other = createStore(); other.activateWorkspace('alice');
  const close = cache.connectWorkspaceTabs(), closeOther = other.connectWorkspaceTabs();
  t.after(() => { close(); closeOther(); });
  for (const store of [cache, other]) {
    await store.loadWorkspace('alice', 'bookmarks', async () => ({ starred: [], pinned: [], folders: [] }));
    await store.loadWorkspace('alice', section(), async () => listing([file('one')]));
  }
  cache.invalidateWorkspaceQueries(['bookmarks']);
  assert.equal(other.workspaceSnapshot('alice', 'bookmarks').cachedAt, 0);
  assert.ok(other.workspaceSnapshot('alice', section()).cachedAt > 0);
  channels[1].onmessage({ data: { account: 'bob', kind: 'invalidate', prefixes: ['["section",'] } });
  assert.ok(other.workspaceSnapshot('alice', section()).cachedAt > 0);
});

test('folder metadata already returned by the server updates cached folders without fetching files again', async t => {
  const { cache } = harness(t);
  const folder = { id: 'work', name: 'Work', section: 'documents', createdAt: '2026-01-01' };
  await cache.loadWorkspace('alice', section(), async () => listing([file('one')], [folder]));
  await cache.loadWorkspace('alice', 'bookmarks', async () => ({ starred: [], pinned: ['work'], folders: [folder] }));
  const edit = cache.beginWorkspaceMutation(optimistic.changeWorkspaceFolder('documents', 'work', { ...folder, color: 'blue' }), ['folders:documents']);
  edit.commit(undefined, { revalidate: false });
  for (const key of [section(), 'bookmarks']) {
    await cache.loadWorkspace('alice', key, async () => { throw new Error('Already confirmed by the write response'); });
    assert.equal(cache.workspaceSnapshot('alice', key).data.folders[0].color, 'blue');
  }
});
