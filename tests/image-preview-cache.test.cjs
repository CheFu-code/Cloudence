const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');
const source = id => `https://files.chefu.co.za/cloudence/files/${id}/content`;

function fixture(t) {
  const cache = load('lib/cache/image-preview-cache.ts');
  const revoked = [];
  let next = 0;
  t.mock.method(URL, 'createObjectURL', () => `blob:preview-${++next}`);
  t.mock.method(URL, 'revokeObjectURL', url => revoked.push(url));
  cache.activateImagePreviewCache('alice');
  t.after(() => cache.activateImagePreviewCache(null));
  return { cache, revoked };
}

test('cached-only thumbnails never fetch missing, expired, changed-version or other-account images', async t => {
  const { cache, revoked } = fixture(t);
  let now = 1_000_000, requests = 0;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(global, 'fetch', async () => { requests++; return new Response('image', { headers: { 'Content-Type': 'image/png' } }); });
  assert.equal(cache.acquireCachedImagePreview('alice', source('missing')), undefined);
  const original = cache.acquireImagePreview('alice', source('one'), 'v1');
  const url = await original.ready;
  original.release();
  const thumbnail = cache.acquireCachedImagePreview('alice', source('one'), 'v1');
  assert.equal(thumbnail.url, url);
  assert.equal(cache.acquireCachedImagePreview('alice', source('one'), 'v2'), undefined);
  assert.equal(cache.acquireCachedImagePreview('bob', source('one'), 'v1'), undefined);
  now += cache.PREVIEW_TTL + 1;
  assert.equal(cache.acquireCachedImagePreview('alice', source('one'), 'v1'), undefined);
  assert.deepEqual(revoked, [], 'visible cached thumbnails keep their bytes until released');
  thumbnail.release();
  assert.ok(revoked.includes(url));
  cache.activateImagePreviewCache('bob');
  assert.equal(cache.acquireCachedImagePreview('alice', source('one'), 'v1'), undefined);
  assert.equal(requests, 1, 'only the original preview load used the network');
});

test('repeated hovers and concurrent previews reuse one authenticated image request', async t => {
  const { cache, revoked } = fixture(t);
  let requests = 0, complete;
  t.mock.method(global, 'fetch', (_src, options) => {
    requests++;
    assert.equal(options.credentials, 'include');
    assert.equal(options.cache, 'no-store');
    return new Promise(resolve => { complete = resolve; });
  });
  const first = cache.acquireImagePreview('alice', source('one'), 'v1');
  const second = cache.acquireImagePreview('alice', source('one'), 'v1');
  first.release(); // Closing one card must not cancel another card's shared read.
  complete(new Response('image bytes', { headers: { 'Content-Type': 'image/png' } }));
  const url = await second.ready;
  second.release();
  const reopened = cache.acquireImagePreview('alice', source('one'), 'v1');
  assert.equal(await reopened.ready, url);
  assert.equal(cache.peekImagePreview('alice', source('one'), 'v1'), url);
  assert.equal(requests, 1);
  assert.deepEqual(revoked, []);
  reopened.release();
});

test('expiry, changed file versions and successful file changes reload only affected previews', async t => {
  const { cache, revoked } = fixture(t);
  let now = 1_000_000, requests = 0;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(global, 'fetch', async () => { requests++; return new Response('image', { headers: { 'Content-Type': 'image/webp' } }); });
  const read = async (id, version = '') => { const lease = cache.acquireImagePreview('alice', source(id), version); const url = await lease.ready; lease.release(); return url; };
  const first = await read('one', 'v1');
  const other = await read('two');
  assert.notEqual(await read('one', 'v2'), first);
  cache.invalidateImagePreviews(['file:one']);
  assert.ok(revoked.includes(first));
  assert.equal(cache.peekImagePreview('alice', source('two')), other);
  await read('one', 'v2');
  assert.equal(requests, 4);
  now += cache.PREVIEW_TTL + 1;
  assert.equal(cache.peekImagePreview('alice', source('two')), undefined);
  await read('two');
  assert.equal(requests, 5);
});

test('closing a pending hover aborts it; logout/account changes reject late responses and revoke images', async t => {
  const { cache, revoked } = fixture(t);
  let complete, signal;
  t.mock.method(global, 'fetch', (_src, options) => { signal = options.signal; return new Promise(resolve => { complete = resolve; }); });
  const pending = cache.acquireImagePreview('alice', source('pending'));
  const rejected = assert.rejects(pending.ready, { name: 'AbortError' });
  pending.release();
  assert.equal(signal.aborted, true);
  complete(new Response('image', { headers: { 'Content-Type': 'image/png' } }));
  await rejected;
  t.mock.method(global, 'fetch', async () => new Response('image', { headers: { 'Content-Type': 'image/png' } }));
  const saved = cache.acquireImagePreview('alice', source('one'));
  const url = await saved.ready;
  saved.release();
  cache.activateImagePreviewCache('bob');
  assert.ok(revoked.includes(url));
  assert.equal(cache.peekImagePreview('alice', source('one')), undefined);
  assert.throws(() => cache.acquireImagePreview('alice', source('one')), /account changed/);
  cache.activateImagePreviewCache(null);
});

test('cache evicts least-used inactive images, skips oversized originals, and permits failed-request retry', async t => {
  const { cache, revoked } = fixture(t);
  t.mock.method(global, 'fetch', async () => new Response('image', { headers: { 'Content-Type': 'image/png' } }));
  let oldest;
  for (let i = 0; i <= cache.MAX_PREVIEW_ENTRIES; i++) {
    const lease = cache.acquireImagePreview('alice', source(`image-${i}`));
    const url = await lease.ready;
    oldest ||= url;
    lease.release();
  }
  assert.ok(revoked.includes(oldest));
  assert.equal(cache.peekImagePreview('alice', source('image-0')), undefined);
  t.mock.method(global, 'fetch', async () => new Response('too large', { headers: { 'Content-Type': 'image/png', 'Content-Length': String(cache.MAX_PREVIEW_IMAGE_BYTES + 1) } }));
  const large = cache.acquireImagePreview('alice', source('large'));
  assert.equal(await large.ready, source('large'), 'large originals retain direct viewing without retained buffers');
  large.release();
  assert.equal(cache.peekImagePreview('alice', source('large')), undefined);
  t.mock.method(global, 'fetch', async () => new Response('denied', { status: 403 }));
  const denied = cache.acquireImagePreview('alice', source('denied'));
  await assert.rejects(denied.ready);
  denied.release();
  t.mock.method(global, 'fetch', async () => new Response('image', { headers: { 'Content-Type': 'image/png' } }));
  const retry = cache.acquireImagePreview('alice', source('denied'));
  assert.ok((await retry.ready).startsWith('blob:'));
  retry.release();
});
