export type InteractionSound = "press" | "select" | "deselect" | "open" | "close" | "star" | "unstar" | "navigate" | "success" | "error";
type Note = { from: number; to?: number; duration: number; delay?: number; volume?: number };
const tones: Record<InteractionSound, Note[]> = {
  press: [{ from: 620, to: 480, duration: 0.035, volume: 0.12 }],
  select: [{ from: 620, to: 850, duration: 0.055 }],
  deselect: [{ from: 650, to: 460, duration: 0.045 }],
  open: [{ from: 420, to: 620, duration: 0.07 }],
  close: [{ from: 560, to: 350, duration: 0.055 }],
  star: [{ from: 740, to: 1100, duration: 0.08 }, { from: 1320, duration: 0.065, delay: 0.035, volume: 0.09 }],
  unstar: [{ from: 780, to: 520, duration: 0.065 }],
  navigate: [{ from: 360, to: 600, duration: 0.065, volume: 0.12 }],
  success: [{ from: 660, duration: 0.065 }, { from: 880, duration: 0.085, delay: 0.05 }],
  error: [{ from: 240, to: 180, duration: 0.12, volume: 0.16 }],
};
const PREFERENCE_KEY = "cloudence.ui-sounds.v1";
const listeners = new Set<() => void>();
const voices = new Map<OscillatorNode, GainNode>();
let enabled = false;
let explicitPreference = false;
let context: AudioContext | undefined;
let output: GainNode | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;
let lastPlayed = -Infinity;
let lastGesture = -Infinity;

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
  if (idle) clearTimeout(idle);
  idle = undefined;
  voices.forEach((envelope, voice) => {
    try { voice.stop(); } catch { /* Already ended. */ }
    voice.disconnect();
    envelope.disconnect();
  });
  voices.clear();
  if (context?.state === "running") context.suspend().catch(() => undefined);
}

function suspendWhenIdle() {
  if (idle) clearTimeout(idle);
  idle = setTimeout(pauseSounds, 1500);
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
    if (context.state !== "running") context.resume().catch(() => undefined);
    suspendWhenIdle();
  } catch { /* Audio support or device failures never interrupt an action. */ }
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

/** Short native tones; no samples, downloads, audio library, animation loop or render work. */
export function playSound(kind: InteractionSound) {
  const now = Date.now();
  if (!enabled || !context || !output || context.state !== "running" ||
    typeof document === "undefined" || document.visibilityState === "hidden" ||
    now - lastGesture > 60_000 || now - lastPlayed < 90 || voices.size + tones[kind].length > 4) return;
  lastPlayed = now;
  try {
    for (const note of tones[kind]) {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      const start = context.currentTime + 0.003 + (note.delay || 0);
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(note.from, start);
      oscillator.frequency.exponentialRampToValueAtTime(note.to || note.from, start + note.duration);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.linearRampToValueAtTime(note.volume || 0.18, start + 0.004);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + note.duration);
      oscillator.connect(envelope);
      envelope.connect(output);
      voices.set(oscillator, envelope);
      oscillator.onended = () => { voices.delete(oscillator); oscillator.disconnect(); envelope.disconnect(); };
      oscillator.start(start);
      oscillator.stop(start + note.duration + 0.005);
    }
    suspendWhenIdle();
  } catch { /* UI updates always take priority over optional audio. */ }
}

export function disposeSounds() {
  pauseSounds();
  const previous = context;
  context = undefined;
  output = undefined;
  lastPlayed = lastGesture = -Infinity;
  if (previous && previous.state !== "closed") previous.close().catch(() => undefined);
}
