const assert = require('node:assert/strict');
const { test } = require('node:test');
const load = require('./helpers/load-typescript.cjs');

function harness(t, { preference, reduce = false, unavailable = false } = {}) {
  const originalWindow = Object.getOwnPropertyDescriptor(global, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(global, 'document');
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const storage = new Map(preference ? [['cloudence.ui-sounds.v1', preference]] : []);
  const contexts = [];
  class Node {
    connected = false;
    connect() { this.connected = true; }
    disconnect() { this.connected = false; }
  }
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
  class AudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};
    oscillators = [];
    constructor() { contexts.push(this); }
    createGain() { const node = new Node(); node.gain = param(); return node; }
    createOscillator() {
      const node = new Node();
      node.frequency = param();
      node.start = () => {};
      node.stop = when => { if (when === undefined) node.onended?.(); };
      this.oscillators.push(node);
      return node;
    }
    async suspend() { this.state = 'suspended'; }
    async resume() { this.state = 'running'; }
    async close() { this.state = 'closed'; }
  }
  const document = { visibilityState: 'visible' };
  Object.defineProperty(global, 'document', { configurable: true, value: document });
  Object.defineProperty(global, 'window', { configurable: true, value: {
    AudioContext: unavailable ? class { constructor() { throw new Error('Audio unavailable'); } } : AudioContext,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    matchMedia: () => ({ matches: reduce }),
  } });
  const sounds = load('lib/interaction-sounds.ts');
  t.after(() => {
    sounds.disposeSounds();
    for (const [name, descriptor] of [['window', originalWindow], ['document', originalDocument]]) {
      if (descriptor) Object.defineProperty(global, name, descriptor); else delete global[name];
    }
  });
  sounds.initializeSounds();
  return { sounds, contexts, storage, document, advance: ms => { now += ms; } };
}

test('sound is lazy, respects mute and reduced motion, and saves an explicit opt-in', t => {
  const { sounds, contexts, storage } = harness(t, { reduce: true });
  sounds.unlockSounds(); sounds.playSound('open');
  assert.equal(contexts.length, 0);
  assert.equal(sounds.getSoundsEnabled(), false);
  sounds.setSoundsEnabled(true);
  assert.equal(storage.get('cloudence.ui-sounds.v1'), 'on');
  assert.equal(contexts.length, 1);
  sounds.followReducedMotion(true);
  assert.equal(sounds.getSoundsEnabled(), true);
  sounds.setSoundsEnabled(false);
  assert.equal(contexts[0].state, 'suspended');
  assert.ok(contexts[0].oscillators.every(node => !node.connected));
});

test('rapid actions and overlapping cues remain bounded; hidden and stale interactions stay silent', t => {
  const { sounds, contexts, document, advance } = harness(t);
  sounds.playSound('star');
  assert.equal(contexts.length, 0); // A toast cannot initialize audio in the background.
  sounds.unlockSounds(); sounds.playSound('star');
  assert.equal(contexts[0].oscillators.length, 2);
  sounds.playSound('success');
  assert.equal(contexts[0].oscillators.length, 2);
  advance(100); sounds.playSound('success');
  assert.equal(contexts[0].oscillators.length, 4);
  advance(100); sounds.playSound('error');
  assert.equal(contexts[0].oscillators.length, 4);
  sounds.pauseSounds();
  document.visibilityState = 'hidden';
  sounds.unlockSounds(); sounds.playSound('open');
  assert.equal(contexts.length, 1);
  document.visibilityState = 'visible';
  sounds.unlockSounds(); advance(60_001); sounds.playSound('success');
  assert.equal(contexts[0].oscillators.length, 4);
  sounds.disposeSounds();
  assert.equal(contexts[0].state, 'closed');
});

test('muted reloads and blocked audio devices do not affect app actions', t => {
  const { sounds, contexts } = harness(t, { preference: 'off', unavailable: true });
  sounds.unlockSounds();
  assert.equal(contexts.length, 0);
  assert.doesNotThrow(() => { sounds.setSoundsEnabled(true); sounds.playSound('select'); });
});

test('popup sounds follow pointer/key-down animation state and do not repeat on click', t => {
  const cues = [], events = new Map();
  class Element {
    dataset = {};
    expanded = 'false';
    closest(selector) { return selector.includes('button') ? this : null; }
    hasAttribute(name) { return name === 'aria-haspopup'; }
    getAttribute(name) { return name === 'aria-expanded' ? this.expanded : null; }
  }
  const replacements = {
    Element, HTMLInputElement: class extends Element {}, HTMLAnchorElement: class extends Element {},
    document: { addEventListener: (key, value) => events.set(key, value), removeEventListener: key => events.delete(key), querySelector: () => null },
    window: { matchMedia: () => ({ addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {} },
  };
  const previous = Object.keys(replacements).map(key => [key, Object.getOwnPropertyDescriptor(global, key)]);
  for (const [key, value] of Object.entries(replacements)) Object.defineProperty(global, key, { configurable: true, value });
  t.after(() => previous.forEach(([key, value]) => { if (value) Object.defineProperty(global, key, value); else delete global[key]; }));
  const { connectInteractionSounds } = load('lib/interaction-sound-events.ts', { './interaction-sounds': {
    initializeSounds() {}, disposeSounds() {}, followReducedMotion() {}, unlockSounds() {}, playSound: kind => cues.push(kind),
  } });
  const dispose = connectInteractionSounds();
  const target = new Element();
  const click = { target, isTrusted: true, button: 0 };
  events.get('pointerdown')(click);
  target.expanded = 'true'; // Radix changes state before the later click arrives.
  events.get('click')(click);
  assert.deepEqual(cues, ['open']);
  events.get('pointerdown')(click);
  target.expanded = 'false';
  events.get('click')(click);
  assert.deepEqual(cues, ['open', 'close']);
  events.get('keydown')({ target, isTrusted: true, key: 'Enter', repeat: false });
  assert.deepEqual(cues, ['open', 'close', 'open']);
  dispose();
  assert.equal(events.size, 0);
});
