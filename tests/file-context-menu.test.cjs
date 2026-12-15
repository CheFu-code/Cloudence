const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

test('right-click opens at the cursor, supports keyboard coordinates, and cleans up without intercepting editing', t => {
  const original = global.Element;
  class Element { closest() { return this.editing ? this : null; } }
  global.Element = Element;
  t.after(() => { if (original) global.Element = original; else delete global.Element; });
  let listener, cleanup, attached = 0;
  const requests = [], sounds = [];
  const card = {
    getBoundingClientRect: () => ({ left: 20, top: 30, width: 200 }),
    addEventListener: (name, fn) => { assert.equal(name, 'contextmenu'); listener = fn; attached++; },
    removeEventListener: (name, fn) => { assert.equal(fn, listener); listener = null; },
  };
  const { useFileContextMenu } = load('hooks/use-file-context-menu.ts', {
    react: {
      useRef: () => ({ current: { closest: () => card } }),
      useState: () => [undefined, value => requests.push(value)],
      useEffect: run => { cleanup = run(); },
    },
    '@/lib/interaction-sounds': { unlockSounds() {}, playSound: kind => sounds.push(kind) },
  });
  useFileContextMenu(false);
  let prevented = 0;
  const target = new Element();
  const event = { target, isTrusted: true, clientX: 350, clientY: 240, preventDefault: () => prevented++ };
  listener(event);
  assert.deepEqual(requests[0], { x: 350, y: 240 });
  assert.deepEqual(sounds, ['open']);
  listener({ ...event, clientX: 0, clientY: 0 });
  assert.deepEqual(requests[1], { x: 120, y: 54 });
  listener({ ...event, clientX: 0, clientY: 20 });
  assert.deepEqual(requests[2], { x: 0, y: 20 });
  listener({ ...event, shiftKey: true });
  listener({ ...event, defaultPrevented: true });
  target.editing = true; listener(event);
  assert.equal(prevented, 3);
  cleanup();
  assert.equal(listener, null);
  useFileContextMenu(true);
  assert.equal(attached, 1); // Pending files never intercept native context menus.
});
