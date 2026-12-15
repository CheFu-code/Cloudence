const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');
const fingerprint = async file => createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex');
const { createUploadBatch } = load('lib/upload-deduplication.ts', {
  '@/lib/upload-fingerprint': { fingerprintUpload: fingerprint },
});
const signal = () => new AbortController().signal;
const saved = { $id: 'saved', name: 'photo.jpg' };

test('an existing fingerprint skips the file transfer; identical selections share the check', async () => {
  let checks = 0, transfers = 0;
  const upload = createUploadBatch(async (hash, size) => { checks++; assert.equal(hash.length, 64); assert.equal(size, 4); return { duplicate: true, name: saved.name }; });
  const transfer = async () => { transfers++; return saved; };
  const result = await Promise.all([upload(new File(['same'], 'photo.jpg'), signal(), transfer), upload(new File(['same'], 'renamed.jpg'), signal(), transfer)]);
  assert.equal(checks, 1); assert.equal(transfers, 0);
  assert.ok(result.every(value => value.duplicate && value.name === saved.name));
});

test('same-batch copies upload once while different contents with the same filename upload separately', async () => {
  let checks = 0, transfers = 0;
  const upload = createUploadBatch(async () => { checks++; return { duplicate: false }; });
  const transfer = async () => { transfers++; await new Promise(setImmediate); return saved; };
  const results = await Promise.all(['a', 'a', 'b'].map(text => upload(new File([text], 'same.jpg'), signal(), transfer)));
  assert.equal(checks, 2); assert.equal(transfers, 2);
  assert.equal(results.filter(value => value.duplicate).length, 1);
});

test('unavailable preflight falls back to verified upload and failed copies can retry', async () => {
  const upload = createUploadBatch(async () => { throw new Error('Old server or offline check'); });
  const file = new File(['retry'], 'retry.txt');
  let transfers = 0;
  const transfer = async () => { if (++transfers === 1) throw new Error('Failed'); return saved; };
  const results = await Promise.allSettled([upload(file, signal(), transfer), upload(file, signal(), transfer)]);
  assert.equal(results[0].status, 'rejected'); assert.equal(results[1].value.duplicate, false);
  assert.equal(transfers, 2);
});

test('canceling a waiting copy does not cancel the original transfer', async () => {
  const upload = createUploadBatch(async () => ({ duplicate: false }));
  const file = new File(['x'], 'a.txt');
  let done;
  const first = upload(file, signal(), () => new Promise(resolve => { done = resolve; }));
  await new Promise(setImmediate);
  const controller = new AbortController();
  const second = upload(file, controller.signal, async () => { throw new Error('Must not transfer'); });
  await new Promise(setImmediate);
  controller.abort();
  await assert.rejects(second, error => error.name === 'AbortError');
  done(saved); assert.equal((await first).duplicate, false);
});

test('worker hashes multiple chunks using bounded slices and matches server SHA-256', async t => {
  const previous = global.self;
  const messages = [];
  global.self = { postMessage: value => messages.push(value) };
  t.after(() => { if (previous === undefined) delete global.self; else global.self = previous; });
  load('workers/upload-fingerprint.worker.ts');
  const file = new File([new Uint8Array(2 * 1024 * 1024 + 13).fill(42)], 'large.bin');
  const sizes = [];
  const original = file.slice.bind(file);
  file.slice = (start, end) => { sizes.push(end - start); return original(start, end); };
  await self.onmessage({ data: file });
  assert.equal(messages[0].sha256, await fingerprint(file));
  assert.equal(sizes.length, 3); assert.ok(sizes.every(size => size <= 1024 * 1024));
});
