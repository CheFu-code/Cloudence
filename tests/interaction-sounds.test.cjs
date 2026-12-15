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
    sources = [];
    buffers = [];
    filters = [];
    sampleRate = 48_000;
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
    createBuffer(channels, length) {
      const samples = new Float32Array(length);
      const buffer = { getChannelData: () => samples };
      this.buffers.push(buffer);
      return buffer;
    }
    createBufferSource() {
      const node = new Node();
      node.start = () => {};
      node.stop = when => { if (when === undefined) node.onended?.(); };
      this.sources.push(node);
      return node;
    }
    createBiquadFilter() {
      const node = new Node();
      node.frequency = param(); node.Q = param();
      this.filters.push(node);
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

test('popup and hover sounds follow menu events without duplicates or touch/disabled cues', t => {
  const cues = [], events = new Map();
  class Element {
    dataset = {};
    expanded = 'false';
    popup = true;
    label = '';
    disabled = false;
    menu = null;
    sidebar = null;
    closest(selector) {
      if (selector.includes('[disabled]') && this.disabled) return this;
      if (selector.includes('[data-ui-sound="none"]') && this.dataset.uiSound === 'none') return this;
      if (!selector.includes('button') && selector.includes('[role="menuitem"]')) return this.menu || (selector.includes('.workspace-nav-link') ? this.sidebar : null);
      return selector.includes('button') ? this : null;
    }
    hasAttribute(name) { return this.popup && (name === 'aria-haspopup' || name === 'aria-expanded'); }
    getAttribute(name) { return name === 'aria-expanded' && this.popup ? this.expanded : name === 'aria-label' ? this.label : null; }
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
    initializeSounds() {}, disposeSounds() {}, followReducedMotion() {}, unlockSounds() {}, playMenuHover: () => cues.push('hover'), playSound: kind => cues.push(kind),
  }, './interaction-sound-target': load('lib/interaction-sound-target.ts') });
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
  target.popup = false;
  target.label = 'Close file details';
  events.get('pointerdown')(click); events.get('click')(click);
  assert.equal(cues.at(-1), 'close');
  target.label = 'Save changes';
  events.get('pointerdown')(click); events.get('click')(click);
  assert.equal(cues.at(-1), 'press');
  target.label = 'Remove access for person@example.test';
  events.get('keydown')({ target, isTrusted: true, type: 'keydown', key: 'Enter', repeat: false });
  const beforeClick = cues.length;
  events.get('click')(click);
  assert.equal(cues.length, beforeClick);
  assert.equal(cues.at(-1), 'remove');
  target.disabled = true;
  events.get('pointerdown')(click); events.get('click')(click);
  assert.equal(cues.length, beforeClick);
  target.disabled = false; target.dataset.uiSound = 'none';
  events.get('pointerdown')(click); events.get('click')(click);
  assert.equal(cues.length, beforeClick);
  target.dataset.uiSound = undefined;
  target.menu = target;
  const icon = new Element(); icon.menu = target;
  const otherOption = new Element(); otherOption.menu = otherOption;
  const hover = { target, relatedTarget: null, isTrusted: true, pointerType: 'mouse', buttons: 0 };
  events.get('pointerover')(hover);
  assert.equal(cues.at(-1), 'hover');
  const afterHover = cues.length;
  events.get('pointerover')({ ...hover, target: icon, relatedTarget: target });
  events.get('pointerover')({ ...hover, relatedTarget: icon });
  events.get('pointerover')({ ...hover, pointerType: 'touch' });
  events.get('pointerover')({ ...hover, buttons: 1 });
  events.get('pointerover')({ ...hover, isTrusted: false });
  target.disabled = true; events.get('pointerover')(hover);
  target.disabled = false; target.dataset.uiSound = 'none'; events.get('pointerover')(hover);
  assert.equal(cues.length, afterHover);
  events.get('pointerover')({ ...hover, target: otherOption, relatedTarget: target });
  assert.equal(cues.length, afterHover + 1);
  const nav = new Element(); nav.sidebar = nav;
  events.get('pointerover')({ ...hover, target: nav, relatedTarget: otherOption });
  assert.equal(cues.length, afterHover + 2);
  const navIcon = new Element(); navIcon.sidebar = nav;
  events.get('pointerover')({ ...hover, target: navIcon, relatedTarget: nav });
  events.get('pointerover')({ ...hover, target: nav, pointerType: 'touch' });
  assert.equal(cues.length, afterHover + 2);
  dispose();
  assert.equal(events.size, 0);
});

test('menu hover reuses tiny audio, resumes after idle, and never masks a click or bypasses mute', async t => {
  const { sounds, contexts, advance } = harness(t);
  sounds.playMenuHover();
  assert.equal(contexts.length, 0); // Pointer movement cannot unlock audio.
  sounds.unlockSounds(); sounds.playMenuHover();
  const context = contexts[0];
  assert.equal(context.sources.length, 1);
  assert.equal(context.buffers[0].getChannelData(0).byteLength, 7680);
  sounds.playSound('press'); // Click wins even immediately after hovering.
  assert.equal(context.oscillators.length, 1);
  sounds.pauseSounds(); advance(100);
  sounds.playMenuHover();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.sources.length, 2);
  assert.equal(context.buffers.length, 1);
  sounds.playMenuHover();
  assert.equal(context.sources.length, 2); // Fast cursor movement is throttled.
  sounds.setSoundsEnabled(false);
  assert.ok(context.sources.every(node => !node.connected));
  assert.ok(context.filters.every(node => !node.connected));
  advance(100); sounds.playMenuHover();
  assert.equal(context.sources.length, 2);
});

test('the first close after idle waits briefly for audio resume, with no stale or muted playback', async t => {
  const { sounds, contexts, advance } = harness(t);
  sounds.unlockSounds();
  const context = contexts[0];
  let resume;
  context.resume = () => new Promise(resolve => { resume = () => { context.state = 'running'; resolve(); }; });
  sounds.pauseSounds();
  sounds.unlockSounds(); sounds.playSound('close');
  assert.equal(context.oscillators.length, 0);
  resume(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.oscillators.length, 1);
  sounds.pauseSounds(); advance(100);
  sounds.unlockSounds(); sounds.playSound('open'); advance(181);
  resume(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.oscillators.length, 1);
  sounds.pauseSounds();
  sounds.unlockSounds(); sounds.playSound('close'); sounds.setSoundsEnabled(false);
  resume(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(context.oscillators.length, 1);
});
