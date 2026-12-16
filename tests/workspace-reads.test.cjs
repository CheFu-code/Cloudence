const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

test('workspace GET readers enforce account matching and keep responses out of shared caches', async () => {
  let calls = 0;
  const readers = load('lib/actions/workspace.actions.ts', {
    './user.actions': { getCurrentUser: async () => ({ $id: 'alice' }) },
    './file.actions': { getFiles: async input => { calls++; return { documents: [], folders: [], total: 0, input }; } },
    './library.actions': {},
  });
  const { GET } = load('app/api/workspace/route.ts', {
    '@/lib/actions/workspace.actions': readers, '@/lib/actions/bookmark.actions': {},
  });
  const request = (account, resource = 'files', input = { types: [], section: 'images' }) => GET(new Request(
    `https://cloudence.example/api/workspace?${new URLSearchParams({ account, resource, input: JSON.stringify(input) })}`));
  const denied = await request('bob');
  assert.equal(denied.status, 401);
  assert.equal(calls, 0, 'a forged account must never reach the data reader');
  const response = await request('alice');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.match(response.headers.get('vary'), /Cookie/);
  assert.equal((await response.json()).data.input.section, 'images');
  assert.equal(calls, 1);
  for (const input of [null, [], { types: ['invalid'] }, { offset: -1 }, { limit: '10' }, { limit: 1000 }, { section: {} }, { sort: 'size-random' }, { folderId: '../other' }, { searchText: 'x'.repeat(201) }]) {
    assert.equal((await request('alice', 'files', input)).status, 400);
  }
  assert.equal((await request('alice', 'arbitrary-proxy')).status, 400);
  assert.equal(calls, 1);
  const projected = await request('alice', 'files', { types: [], ownerId: 'bob', arbitrary: 'untrusted' });
  const input = (await projected.json()).data.input;
  assert.equal(input.ownerId, undefined);
  assert.equal(input.arbitrary, undefined);
});

test('independent client reads start concurrently and forward no session tokens to JavaScript', async t => {
  const requests = [];
  t.mock.method(global, 'fetch', (url, options) => new Promise(resolve => requests.push({ url, options, resolve })));
  const readers = load('lib/cache/workspace-reads.ts');
  const first = readers.readWorkspaceFiles('alice', { types: ['document'] });
  const second = readers.readWorkspaceDashboard('alice');
  assert.equal(requests.length, 2, 'both reads start without waiting on an action queue');
  for (const request of requests) {
    assert.ok(request.url.startsWith('/api/workspace?'));
    assert.equal(request.options.credentials, 'same-origin');
    assert.equal(request.options.cache, 'no-store');
    assert.equal(request.options.headers, undefined, 'the browser supplies HttpOnly session cookies');
    request.resolve(Response.json({ data: { value: request.url } }));
  }
  assert.ok((await first).data); assert.ok((await second).data);
});

test('intent prefetch reuses navigation keys and skips confirmed, offline and data-saving reads', async t => {
  const previous = ['window', 'navigator'].map(name => [name, Object.getOwnPropertyDescriptor(global, name)]);
  Object.defineProperty(global, 'window', { configurable: true, value: { location: { href: 'https://cloudence.example/documents', origin: 'https://cloudence.example' } } });
  Object.defineProperty(global, 'navigator', { configurable: true, value: { onLine: true, connection: { saveData: false } } });
  t.after(() => previous.forEach(([name, descriptor]) => descriptor ? Object.defineProperty(global, name, descriptor) : delete global[name]));
  let reads = 0, cached = false, key;
  const listing = { documents: [], folders: [], total: 0 };
  const { prefetchWorkspaceHref } = load('lib/cache/prefetch-workspace.ts', {
    './browser-workspace': {
      activeWorkspaceAccount: () => 'alice', hydrateWorkspace() {},
      workspaceSnapshot: () => cached ? { data: listing, cachedAt: 123 } : {},
      loadWorkspace: async (_account, target, loader) => { key = target; reads++; await loader(); cached = true; },
    },
    './workspace-resources': load('lib/cache/workspace-resources.ts'),
    './workspace-paths': load('lib/cache/workspace-paths.ts'),
    '@/lib/bookmarks': {}, '@/lib/shared-with-me': {}, '@/lib/shared-by-me': {},
    '@/lib/utils': { getFileTypesParams: () => ['document'] },
    './workspace-reads': { readWorkspaceFiles: async () => ({ data: listing }) },
  });
  await prefetchWorkspaceHref('/documents?folder=invoices');
  assert.equal(key, JSON.stringify(['section', 'documents', '', 'invoices', 0]));
  await prefetchWorkspaceHref('/documents?folder=invoices');
  assert.equal(reads, 1);
  cached = false;
  navigator.onLine = false;
  await prefetchWorkspaceHref('/images');
  navigator.onLine = true; navigator.connection.saveData = true;
  await prefetchWorkspaceHref('/media');
  navigator.connection.saveData = false;
  await prefetchWorkspaceHref('https://external.example/documents');
  await prefetchWorkspaceHref('/settings');
  assert.equal(reads, 1);
});
