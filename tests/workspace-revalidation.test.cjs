const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

test('visible tabs revalidate on timer, focus, and reconnect, while manual refresh forces a read', (t) => {
  const previous = ['window', 'navigator', 'document'].map((name) => [name, Object.getOwnPropertyDescriptor(global, name)]);
  const win = new EventTarget();
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  Object.defineProperty(global, 'window', { configurable: true, value: win });
  Object.defineProperty(global, 'document', { configurable: true, value: doc });
  Object.defineProperty(global, 'navigator', { configurable: true, value: { onLine: true } });
  t.after(() => previous.forEach(([name, descriptor]) => {
    if (descriptor) Object.defineProperty(global, name, descriptor);
    else delete global[name];
  }));
  const cleanups = [];
  const reads = [];
  let tick;
  let cleared = false;
  t.mock.method(global, 'setInterval', (callback, interval) => { assert.equal(interval, 60_000); tick = callback; return 42; });
  t.mock.method(global, 'clearInterval', (id) => { assert.equal(id, 42); cleared = true; });
  const hook = load('hooks/use-workspace-query.ts', {
    react: {
      useCallback: (callback) => callback,
      useEffect: (effect) => cleanups.push(effect()),
      useState: () => [false, () => {}],
      useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
    },
    '@/components/WorkspaceCacheProvider': { useWorkspaceAccount: () => 'alice' },
    '@/lib/cache/browser-workspace': {
      FRESH_MS: 60_000,
      workspaceSnapshot: () => ({ cachedAt: 123, refreshing: false, data: { value: 1 } }),
      hydrateWorkspace: () => {},
      loadWorkspace: async (account, key, _loader, force) => reads.push({ account, key, force }),
    },
  });
  const query = hook.useWorkspaceQuery('documents', async () => ({ value: 1 }), () => true);
  const start = reads.length;
  tick();
  win.dispatchEvent(new Event('focus'));
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(reads.length, start + 3);
  doc.visibilityState = 'hidden';
  tick();
  assert.equal(reads.length, start + 3, 'hidden tabs must skip periodic reads');
  navigator.onLine = false;
  win.dispatchEvent(new Event('offline'));
  assert.equal(reads.length, start + 3);
  navigator.onLine = true;
  win.dispatchEvent(new Event('online'));
  assert.equal(reads.length, start + 4);
  query.refresh();
  assert.equal(reads.at(-1).force, true);
  assert.ok(reads.slice(0, -1).every((read) => read.force === false));
  cleanups.forEach((cleanup) => cleanup?.());
  assert.equal(cleared, true);
  const end = reads.length;
  win.dispatchEvent(new Event('focus'));
  win.dispatchEvent(new Event('online'));
  assert.equal(reads.length, end);
});
