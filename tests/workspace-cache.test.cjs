const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

function harness() {
  const entries = new Map();
  const policies = [];
  let user = { $id: 'alice' };
  let checks = 0;
  const cache = load('lib/workspace-cache.ts', {
    'server-only': {},
    '@/lib/actions/user.actions': { getCurrentUser: async () => { checks++; return user; } },
    'next/cache': {
      unstable_cache: (loader, keys, policy) => async () => {
        policies.push({ keys, ...policy });
        const key = JSON.stringify(keys);
        if (!entries.has(key)) entries.set(key, { value: await loader(), tags: policy.tags });
        return entries.get(key).value;
      },
      revalidateTag: (tag) => {
        for (const [key, entry] of entries) if (entry.tags.includes(tag)) entries.delete(key);
      },
    },
  });
  return { cache, policies, checks: () => checks, setUser: (next) => { user = next; } };
}

test('repeated reads reuse results, validate auth, and separate accounts, sessions, and queries', async () => {
  const h = harness();
  let calls = 0;
  const read = (url = '/files?offset=0', cookie = 'session-a') => h.cache.cachedWorkspaceRead(
    url, { Cookie: cookie }, async () => ++calls,
  );
  assert.equal(await read(), 1);
  assert.equal(await read(), 1);
  assert.equal(h.checks(), 2);
  assert.equal(await read('/files?offset=100'), 2);
  assert.equal(await read('/files?offset=0', 'session-b'), 3);
  h.setUser({ $id: 'bob' });
  assert.equal(await read(), 4);
  assert.ok(h.policies.every((policy) => policy.revalidate === 60));
  assert.ok(!JSON.stringify(h.policies).includes('session-a'));
  h.setUser(null);
  await assert.rejects(read(), /sign in/);
  assert.equal(calls, 4);
});

test('invalidation clears all sessions for an account and preserves another account', async () => {
  const h = harness();
  let calls = 0;
  const read = (cookie) => h.cache.cachedWorkspaceRead('/files', { Cookie: cookie }, async () => ++calls);
  await read('a');
  await read('b');
  h.setUser({ $id: 'bob' });
  assert.equal(await read('c'), 3);
  h.setUser({ $id: 'alice' });
  await h.cache.invalidateWorkspaceCache();
  assert.equal(await read('a'), 4);
  assert.equal(await read('b'), 5);
  h.setUser({ $id: 'bob' });
  assert.equal(await read('c'), 3);
});

test('failed reads are retried rather than stored', async () => {
  const h = harness();
  let calls = 0;
  const read = () => h.cache.cachedWorkspaceRead('/files', { Cookie: 'a' }, async () => {
    if (++calls === 1) throw new Error('API unavailable');
    return 'recovered';
  });
  await assert.rejects(read(), /API unavailable/);
  assert.equal(await read(), 'recovered');
});

test('file reads opt into caching, downloads stay live, and successful mutations invalidate', async (t) => {
  let invalidations = 0;
  const cached = [];
  const refreshed = [];
  let fail = false;
  t.mock.method(global, 'fetch', async () => new Response(JSON.stringify(
    fail ? { message: 'Denied' } : { total: 0, documents: [], recentFiles: [], quota: {}, status: 'success' },
  ), { status: fail ? 403 : 200 }));
  const mocks = {
    '@/lib/workspace-cache': {
      cachedWorkspaceRead: async (url, _headers, loader) => { cached.push(url); return loader(); },
      invalidateWorkspaceCache: async () => { invalidations++; },
    },
    '@/lib/session-headers': { sessionHeaders: async () => ({ Cookie: 'session-a' }) },
    '@/lib/cloudence-file': { normalizeFile: (file) => file },
    '@/lib/file-input': { normalizeEmails: (emails) => emails, renameFilename: (name) => name },
    'next/cache': { revalidatePath: (...args) => refreshed.push(args) },
  };
  const actions = load('lib/actions/file.actions.ts', mocks);
  await actions.getFiles({ section: 'documents' });
  await actions.getTotalSpaceUsed();
  await actions.getDashboardData();
  assert.equal(cached.length, 3);
  await actions.getFileDownloadUrl('one');
  assert.equal(cached.length, 3);
  await actions.saveFolder({ section: 'documents', name: 'Work', refresh: false });
  assert.equal(invalidations, 1);
  assert.deepEqual(refreshed, []);
  fail = true;
  assert.equal((await actions.deleteFile({ fileId: 'one', path: '/documents' })).error, 'Denied');
  assert.equal(invalidations, 1);
  fail = false;
  const library = load('lib/actions/library.actions.ts', mocks);
  await library.restoreTrash('one');
  await library.restoreFileVersion('one', 'version');
  assert.equal(invalidations, 3);
  await actions.refreshWorkspace();
  assert.equal(invalidations, 4);
  assert.deepEqual(refreshed, [], 'expiring server tags must not rerender the authenticated layout');
});
