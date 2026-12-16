const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

test('workspace links never speculatively prefetch authenticated routes', () => {
  const NextLink = () => null;
  const { WorkspaceLink } = load('components/WorkspaceLink.tsx', {
    'next/link': NextLink,
  });
  const element = WorkspaceLink({
    href: '/storage-health',
    children: 'Storage health',
  });
  assert.equal(element.type, NextLink);
  assert.equal(element.props.prefetch, false);
});

test('file DTOs allowlist nested owner fields and reject malformed metadata', () => {
  const { normalizeFile } = load('lib/cloudence-file.ts');
  const file = normalizeFile({ id: 'one', type: 'unexpected', size: 'NaN', users: ['reader@example.test', null, { token: 'private' }],
    owner: { id: 'owner', fullName: 'Owner', email: 'owner@example.test', admin: true, credentials: 'private' },
    storageKey: 'private', signedUrl: 'private', sha256: 'private' });
  assert.deepEqual(file.owner, { id: 'owner', fullName: 'Owner', email: 'owner@example.test' });
  assert.deepEqual(file.users, ['reader@example.test']);
  assert.equal(file.type, 'other');
  assert.equal(file.size, 0);
  assert.ok(!JSON.stringify(file).includes('private'));
});

test('sharing models preserve inherited/direct access, expiry, filtering and unavailable links', () => {
  const helpers = load('lib/shared-by-me.ts', { './cache/workspace-resources': {} });
  const folder = { id: 'project', name: 'Project', sharedWith: ['folder@example.test'] };
  const file = { $id: 'one', name: 'Report.pdf', isOwner: true, folderId: 'project', users: ['direct@example.test'], shareExpiresAt: '2020-01-01' };
  const link = { id: 'link', fileId: 'missing', fileName: 'Removed image', status: 'active', expiresAt: '2099-01-01', downloads: 0, maxDownloads: 5 };
  const data = { documents: [file, { ...file, $id: 'not-owned', isOwner: false }], folders: [folder], links: [link] };
  const files = helpers.sharingItems(data, 'files', 'folder@example.test');
  assert.equal(files.count, 1);
  assert.deepEqual(files.files[0].recipients.map(value => value.status), ['expired', 'active']);
  assert.equal(files.links.length, 0);
  assert.equal(helpers.sharingItems(data, 'folders', 'Project').folders[0].recipients[0].viaFolder, true);
  assert.equal(helpers.sharingItems(data, 'links', 'Removed').links[0].status, 'unavailable');
  assert.equal(helpers.sharingItems(undefined, 'files', '').count, 0);
});

test('folder ordering prioritizes pins while keeping the requested sort and source intact', () => {
  const { visibleFolders } = load('lib/folder-view.ts');
  const folders = [ { id: 'a', name: 'Alpha', createdAt: '2026-01-01' }, { id: 'z', name: 'Zulu', createdAt: '2026-01-02' }, { id: 'b', name: 'Beta', createdAt: '2026-01-03' } ];
  assert.deepEqual(visibleFolders(folders, '', 'name-asc', ['z']).map(folder => folder.id), ['z', 'a', 'b']);
  assert.deepEqual(visibleFolders(folders, '', 'newest', ['z']).map(folder => folder.id), ['z', 'b', 'a']);
  assert.deepEqual(folders.map(folder => folder.id), ['a', 'z', 'b']);
});

test('entitlements reuse the request result and expose only the client feature-gate fields', async t => {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  t.after(() => { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; });
  let reads = 0;
  const { getWorkspaceEntitlement } = load('lib/server-workspace-entitlement.ts', {
    'server-only': {},
    react: { cache: callback => { let request; return () => request ||= callback(); } },
    './actions/file.actions': { getTotalSpaceUsed: async () => { reads++; return { plan: '100gb', expiresAt: '2099-01-01', used: 123, document: { size: 123 }, internal: 'private' }; } },
  });
  const [layout, pricing] = await Promise.all([getWorkspaceEntitlement(), getWorkspaceEntitlement()]);
  assert.equal(reads, 1);
  assert.deepEqual(layout, { plan: '100gb', expiresAt: '2099-01-01' });
  assert.equal(layout, pricing);
});

test('filename search hides previous-account results before effects run and ignores late responses', async () => {
  let account = 'alice', index = 0;
  const state = [], effects = [], cleanups = [];
  let complete;
  const { useFileSearch } = load('hooks/use-file-search.ts', {
    react: {
      useState: initial => { const slot = index++; if (!(slot in state)) state[slot] = initial; return [state[slot], value => { state[slot] = typeof value === 'function' ? value(state[slot]) : value; }]; },
      useEffect: callback => effects.push(callback),
    },
    '@/components/WorkspaceCacheProvider': { useWorkspaceAccount: () => account },
    'next/navigation': { useSearchParams: () => new URLSearchParams('query=report'), usePathname: () => '/documents', useRouter: () => ({ push() {} }) },
    'use-debounce': { useDebounce: query => [query] },
    '@/lib/actions/file.actions': { getFiles: () => new Promise(resolve => { complete = resolve; }) },
  });
  const render = () => { index = 0; return useFileSearch(); };
  const flush = () => { cleanups.splice(0).forEach(cleanup => cleanup?.()); effects.splice(0).forEach(effect => cleanups.push(effect())); };
  render(); flush();
  complete({ documents: [{ $id: 'alice-private' }] }); await new Promise(setImmediate);
  assert.equal(render().results[0].$id, 'alice-private');
  flush();
  const lateAlice = complete;
  account = 'bob';
  assert.deepEqual(render().results, [], 'no private render while waiting for effect cleanup');
  flush();
  lateAlice({ documents: [{ $id: 'alice-late' }] }); await new Promise(setImmediate);
  assert.deepEqual(render().results, []);
  complete({ documents: [{ $id: 'bob-file' }] }); await new Promise(setImmediate);
  assert.ok(render().results.every(file => file.$id !== 'alice-private'));
  cleanups.forEach(cleanup => cleanup?.());
});

test('file library ignores reads completed after unmount or account changes and keys private state by account', async () => {
  for (const changeAccount of [false, true]) {
    let account = 'alice', complete, cleanup;
    const updates = [];
    const Manager = load('components/FileLibraryManager.tsx', {
      react: { useState: initial => [initial, value => updates.push(value)], useRef: current => ({ current }), useCallback: callback => callback, useEffect: effect => { cleanup = effect(); } },
      'react/jsx-runtime': { jsx: (type, props, key) => ({ type, props, key }), jsxs: (type, props, key) => ({ type, props, key }) },
      '@/lib/actions/library.actions': { getFileVersions: () => new Promise(resolve => { complete = resolve; }) },
      '@/lib/client-api': {}, '@/lib/ocr/upload-events': {}, '@/lib/actions/file.actions': {},
      '@/lib/cache/browser-workspace': { activeWorkspaceAccount: () => account }, '@/lib/utils': {},
      './WorkspaceCacheProvider': { useWorkspaceAccount: () => account },
      './WorkspacePlanProvider': { useWorkspaceFeatures: () => ({ versionHistory: true }) },
      '@/hooks/use-toast': { useToast: () => ({ toast() {} }) },
    }).default;
    const content = Manager({ file: { $id: 'file', extension: 'pdf' }, mode: 'versions' });
    assert.equal(content.key, 'alice:file:versions');
    content.type(content.props);
    if (changeAccount) account = 'bob'; else cleanup();
    const beforeCompletion = updates.length;
    complete({ versions: [{ id: 'private-version' }], canRestore: true });
    await new Promise(setImmediate);
    assert.equal(updates.length, beforeCompletion);
    cleanup();
  }
});

test('view preferences keep mobile defaults and saved choices usable when storage is blocked', t => {
  const original = Object.getOwnPropertyDescriptor(global, 'window');
  t.after(() => original ? Object.defineProperty(global, 'window', original) : delete global.window);
  for (const saved of [null, 'grid', 'blocked']) {
    const state = [], effects = [], writes = [];
    let cursor = 0;
    Object.defineProperty(global, 'window', { configurable: true, value: {
      localStorage: { getItem() { if (saved === 'blocked') throw Error('blocked'); return saved; }, setItem(_key, value) { if (saved === 'blocked') throw Error('blocked'); writes.push(value); } },
      matchMedia: () => ({ matches: true }), addEventListener() {}, removeEventListener() {},
    } });
    const { useFileView } = load('hooks/use-file-view.ts', {
      react: { useState: initial => { const slot = cursor++; if (!(slot in state)) state[slot] = initial; return [state[slot], value => { state[slot] = value; }]; }, useEffect: callback => effects.push(callback), useMemo: callback => callback() },
      '@/constants': { sortTypes: [{ value: 'name-asc' }] }, '@/lib/file-sort': { sortFiles: files => files },
      '@/lib/workspace-preferences': { DEFAULT_FILE_VIEW_KEY: 'view' },
    });
    const render = () => { cursor = 0; return useFileView([], 'name-asc'); };
    render(); const cleanups = effects.splice(0).map(effect => effect());
    assert.equal(render().currentView, saved === 'grid' ? 'grid' : 'list');
    assert.equal(writes.length, saved === null ? 1 : 0);
    assert.doesNotThrow(() => render().setCurrentView('grid'));
    assert.equal(render().currentView, 'grid');
    cleanups.forEach(cleanup => cleanup?.());
  }
});
