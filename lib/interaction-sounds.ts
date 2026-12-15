export type InteractionSound = "hover" | "press" | "select" | "deselect" | "open" | "close" | "star" | "unstar" | "navigate" | "remove" | "drop" | "success" | "error";
type Note = { from: number; to?: number; duration: number; delay?: number; volume?: number; noise?: boolean };
const tones: Record<InteractionSound, Note[]> = {
  hover: [{ from: 2400, to: 1300, duration: 0.035, volume: 0.12, noise: true }],
  press: [{ from: 760, to: 510, duration: 0.045, volume: 0.15 }],
  select: [{ from: 620, to: 850, duration: 0.055 }],
  deselect: [{ from: 650, to: 460, duration: 0.045 }],
  open: [{ from: 380, to: 760, duration: 0.085, volume: 0.16 }],
  close: [{ from: 620, to: 280, duration: 0.085, volume: 0.15 }],
  remove: [{ from: 360, to: 190, duration: 0.085, volume: 0.15 }],
  drop: [{ from: 190, to: 380, duration: 0.075 }, { from: 760, duration: 0.06, delay: 0.04, volume: 0.1 }],
  star: [{ from: 740, to: 1100, duration: 0.08 }, { from: 1320, duration: 0.065, delay: 0.035, volume: 0.09 }],
  unstar: [{ from: 780, to: 520, duration: 0.065 }],
  navigate: [{ from: 360, to: 600, duration: 0.065, volume: 0.12 }],
  success: [{ from: 660, duration: 0.065 }, { from: 880, duration: 0.085, delay: 0.05 }],
  error: [{ from: 240, to: 180, duration: 0.12, volume: 0.16 }],
};
const PREFERENCE_KEY = "cloudence.ui-sounds.v1";
const listeners = new Set<() => void>();
const voices = new Map<AudioScheduledSourceNode, { envelope: GainNode; filter?: BiquadFilterNode }>();
let enabled = false;
let explicitPreference = false;
let context: AudioContext | undefined;
let output: GainNode | undefined;
let hoverBuffer: AudioBuffer | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;
let lastPlayed = -Infinity;
let lastKind: InteractionSound | undefined;
let lastGesture = -Infinity;
let resuming: Promise<void> | undefined;
let pendingCue: { kind: InteractionSound; at: number } | undefined;

export const getSoundsEnabled = () => enabled;
export const getServerSoundsEnabled = () => false;
export function subscribeSounds(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function update(enabledValue: boolean) {
  enabled = enabledValue;
  listeners.forEach(listener => listener());
}

export function initializeSounds() {
  try {
    const value = window.localStorage.getItem(PREFERENCE_KEY);
    explicitPreference = value === "on" || value === "off";
    update(explicitPreference ? value === "on" : !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch { update(false); } // Private/blocked storage starts quietly; the toggle still works.
}

export function pauseSounds() {
  pendingCue = undefined;
  if (idle) clearTimeout(idle);
  idle = undefined;
  voices.forEach(({ envelope, filter }, voice) => {
    try { voice.stop(); } catch { /* Already ended. */ }
    voice.disconnect();
    envelope.disconnect();
    filter?.disconnect();
  });
  voices.clear();
  if (context?.state === "running") context.suspend().catch(() => undefined);
}

function suspendWhenIdle() {
  if (idle) clearTimeout(idle);
  idle = setTimeout(pauseSounds, 1500);
}

function resumeSounds() {
  if (!context || context.state === "running" || resuming) return;
  const current = context;
  const resumed = current.resume().then(() => {
    if (context !== current) return;
    const cue = pendingCue;
    pendingCue = undefined;
    if (cue && Date.now() - cue.at <= (cue.kind === "hover" ? 80 : 180)) playSound(cue.kind);
  }).catch(() => { if (context === current) pendingCue = undefined; }).finally(() => { if (resuming === resumed) resuming = undefined; });
  resuming = resumed;
}

/** Call synchronously from a trusted click, key or pointer handler. No autoplay. */
export function unlockSounds() {
  if (!enabled || typeof window === "undefined" || document.visibilityState === "hidden") return;
  lastGesture = Date.now();
  try {
    const Audio = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    if (!context || context.state === "closed") {
      context = new Audio({ latencyHint: "interactive" });
      output = context.createGain();
      output.gain.value = 0.16;
      output.connect(context.destination);
    }
    resumeSounds();
    suspendWhenIdle();
  } catch { /* Audio support or device failures never interrupt an action. */ }
}

/** Hover can reuse gesture-unlocked audio, but never creates an audio context. */
export function playMenuHover() {
  if (!enabled || !context || context.state === "closed" || document.visibilityState === "hidden" || Date.now() - lastGesture > 60_000) return;
  try { resumeSounds(); playSound("hover"); } catch { /* Hover feedback is optional. */ }
}

export function setSoundsEnabled(value: boolean) {
  explicitPreference = true;
  update(value);
  try { window.localStorage.setItem(PREFERENCE_KEY, value ? "on" : "off"); } catch { /* Keep this session's choice. */ }
  if (value) { unlockSounds(); playSound("select"); } else pauseSounds();
}

export function followReducedMotion(reduce: boolean) {
  if (!explicitPreference) { update(!reduce); if (reduce) pauseSounds(); }
}

/** Native tones and a tiny reused noise buffer; no downloads, library or render work. */
export function playSound(kind: InteractionSound) {
  const now = Date.now();
  if (!enabled || !context || !output ||
    typeof document === "undefined" || document.visibilityState === "hidden" ||
    now - lastGesture > 60_000) return;
  if (context.state !== "running") {
    if (resuming && (kind !== "hover" || !pendingCue)) pendingCue = { kind, at: now };
    return;
  }
  const cooldown = kind === "hover" ? 85 : 65;
  // A quiet hover must not mask the subsequent deliberate click or confirmation.
  if ((now - lastPlayed < cooldown && !(lastKind === "hover" && kind !== "hover")) ||
    voices.size + tones[kind].length > (kind === "hover" ? 2 : 4)) return;
  lastPlayed = now;
  lastKind = kind;
  try {
    for (const note of tones[kind]) {
      const envelope = context.createGain();
      const start = context.currentTime + 0.003 + (note.delay || 0);
      let voice: AudioScheduledSourceNode;
      let filter: BiquadFilterNode | undefined;
      if (note.noise) {
        if (!hoverBuffer) {
          hoverBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.04), context.sampleRate);
          const samples = hoverBuffer.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        }
        const source = context.createBufferSource();
        source.buffer = hoverBuffer;
        filter = context.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 0.8;
        filter.frequency.setValueAtTime(note.from, start);
        filter.frequency.exponentialRampToValueAtTime(note.to || note.from, start + note.duration);
        source.connect(filter);
        filter.connect(envelope);
        voice = source;
      } else {
        const oscillator = context.createOscillator();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(note.from, start);
        oscillator.frequency.exponentialRampToValueAtTime(note.to || note.from, start + note.duration);
        oscillator.connect(envelope);
        voice = oscillator;
      }
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(note.volume || 0.18, start + 0.004);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + note.duration);
      envelope.connect(output);
      voices.set(voice, { envelope, filter });
      voice.onended = () => { voices.delete(voice); voice.disconnect(); filter?.disconnect(); envelope.disconnect(); };
      voice.start(start);
      voice.stop(start + note.duration + 0.005);
    }
    suspendWhenIdle();
  } catch { /* UI updates always take priority over optional audio. */ }
}

export function disposeSounds() {
  pauseSounds();
  const previous = context;
  context = undefined;
  output = undefined;
  hoverBuffer = undefined;
  resuming = undefined;
  lastPlayed = lastGesture = -Infinity;
  lastKind = undefined;
  if (previous && previous.state !== "closed") previous.close().catch(() => undefined);
}
