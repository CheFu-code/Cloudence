const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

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
  const createStore = () => load('lib/cache/browser-workspace.ts', { './workspace-storage': storage });
  const cache = createStore();
  cache.activateWorkspace('alice');
  return { cache, storage, redirects, createStore };
}

test('browser cache deduplicates reads and reuses fresh persisted results after remounting', async (t) => {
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
  await restored.loadWorkspace('alice', 'documents', loader);
  assert.equal(calls, 1);
  assert.deepEqual(restored.workspaceSnapshot('alice', 'documents').data, { value: 1 });
  assert.equal(restored.workspaceSnapshot('bob', 'documents').data, undefined);
});

test('stale data stays visible during refresh and network failures; offline reads do not call the API', async (t) => {
  const { cache } = harness(t);
  let now = 1_000_000;
  t.mock.method(Date, 'now', () => now);
  await cache.loadWorkspace('alice', 'documents', async () => ({ value: 1 }));
  now += 61_000;
  let reject;
  const request = cache.loadWorkspace('alice', 'documents', () => new Promise((_resolve, fail) => { reject = fail; }));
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

test('storage expires old metadata and never persists signed links', (t) => {
  const { storage } = harness(t);
  const safe = storage.safeMetadata({
    documents: [{ url: 'https://api.chefu.co.za/cloudence/files/one/content?token=private', signedUrl: 'secret', downloadUrl: 'secret' }],
  });
  assert.equal(safe.documents[0].url, 'https://api.chefu.co.za/cloudence/files/one/content');
  assert.equal(safe.documents[0].signedUrl, undefined);
  assert.equal(safe.documents[0].downloadUrl, undefined);
  storage.writeStored('alice', 'files', safe, Date.now() - storage.MAX_CACHE_AGE - 1);
  assert.equal(storage.readStored('alice', 'files'), null);
  window.sessionStorage.setItem(storage.storageKey('alice', 'files'), '{broken');
  assert.equal(storage.readStored('alice', 'files'), null);
});
