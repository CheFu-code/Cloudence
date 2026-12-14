const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');
const { budgetContentPages, supportsContentIndex, CONTENT_LIMITS } = load('lib/ocr/types.ts');
const { rasterDimensions } = load('lib/ocr/image-dimensions.ts');
const { workspaceFeatures } = load('lib/plan-features.ts');
const page = text => ({ page: 1, text, source: 'ocr', width: 100, height: 100, confidence: 85, boxes: [] });

test('content indexing permits only supported bounded files and paid, unexpired plans', () => {
  for (const extension of ['png', 'jpg', 'jpeg', 'webp', 'pdf']) assert.equal(supportsContentIndex({ extension, size: 100 }), true);
  for (const extension of ['svg', 'docx', 'gif', 'exe']) assert.equal(supportsContentIndex({ extension, size: 100 }), false);
  assert.equal(supportsContentIndex({ extension: 'png', size: CONTENT_LIMITS.bytes + 1 }), false);
  for (const plan of ['50gb', '100gb']) {
    assert.equal(workspaceFeatures({ plan, expiresAt: new Date(Date.now() + 60000).toISOString() }).contentSearch, true);
    assert.equal(workspaceFeatures({ plan, expiresAt: '2020-01-01' }).contentSearch, false);
  }
  assert.equal(workspaceFeatures({ plan: 'free', expiresAt: '2099-01-01' }).contentSearch, false);
});
test('text budgets preserve complete searchable words and mark partial indexing', () => {
  const result = budgetContentPages([page(Array.from({ length: 5000 }, (_, i) => `word${i}`).join(' ')), { ...page('after limit'), page: 2 }]);
  assert.equal(result.truncated, true);
  assert.equal(new Set(result.pages.map(page => page.text).join(' ').match(/\w+/g)).size, 4096);
  assert.equal(result.pages[1].text, '');
  const text = budgetContentPages([page('hello '.repeat(20000))]);
  assert.equal(text.truncated, true); assert.ok(text.pages[0].text.length <= CONTENT_LIMITS.characters);
  assert.equal(budgetContentPages([page('hello world')]).truncated, false);
});
test('raster header inspection rejects invalid images before decoding', () => {
  const png = Buffer.alloc(24); png[0] = 137; png.write('PNG', 1); png.writeUInt32BE(2400, 16); png.writeUInt32BE(1800, 20);
  assert.deepEqual(rasterDimensions(png), { width: 2400, height: 1800 });
  assert.throws(() => rasterDimensions(Buffer.from('<svg>')), /could not be decoded/);
});
