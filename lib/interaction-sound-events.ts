import { disposeSounds, followReducedMotion, initializeSounds, playMenuHover, playSound, unlockSounds } from "./interaction-sounds";
import { SOUND_TARGET, soundForTarget } from "./interaction-sound-target";

function element(event: Event) {
  return event.target instanceof Element ? event.target : null;
}

const MENU_OPTION = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], .workspace-nav-link';

export function connectInteractionSounds() {
  initializeSounds();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const handledClicks = new WeakSet<Element>();
  const cue = (target: HTMLElement) => { const sound = soundForTarget(target); if (sound) playSound(sound); };
  const hover = (event: PointerEvent) => {
    if (!event.isTrusted || event.pointerType !== "mouse" || event.buttons !== 0) return;
    const target = element(event)?.closest<HTMLElement>(MENU_OPTION);
    if (!target || target.closest('[disabled], [aria-disabled="true"], [data-disabled], [inert], [data-ui-sound="none"]')) return;
    // Icon/text boundaries inside the same option are not new menu interactions.
    if (event.relatedTarget instanceof Element && event.relatedTarget.closest(MENU_OPTION) === target) return;
    playMenuHover();
  };
  const gesture = (event: Event) => {
    if (!event.isTrusted || (typeof PointerEvent !== "undefined" && event instanceof PointerEvent && event.button !== 0)) return;
    const target = element(event)?.closest<HTMLElement>(SOUND_TARGET);
    if (!target || target.closest('[disabled], [aria-disabled="true"], [inert], [data-ui-sound="none"]')) return;
    handledClicks.delete(target);
    unlockSounds();
    // Radix opens on pointer/key down, before click; cue its entrance, not its updated state.
    if (target.hasAttribute("aria-haspopup") || target.hasAttribute("aria-expanded") || target.getAttribute("role") === "tab" ||
      (event.type === "keydown" && !(target instanceof HTMLInputElement))) {
      handledClicks.add(target);
      cue(target);
    }
  };
  const click = (event: MouseEvent) => {
    if (!event.isTrusted || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const target = element(event)?.closest<HTMLElement>(SOUND_TARGET);
    if (!target || target.closest('[disabled], [aria-disabled="true"], [inert], [data-ui-sound="none"]')) return;
    if (handledClicks.has(target)) { handledClicks.delete(target); return; }
    unlockSounds();
    cue(target);
  };
  const key = (event: KeyboardEvent) => {
    if (event.repeat || !event.isTrusted) return;
    if (event.key === "Enter" || event.key === " ") gesture(event);
    if (event.key === "Escape" && document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"], [aria-expanded="true"][aria-controls]')) {
      unlockSounds();
      playSound("close");
    }
  };
  const outside = (event: PointerEvent) => {
    if (!event.isTrusted || event.button !== 0) return;
    const target = element(event);
    if (!target || target.closest(SOUND_TARGET)) return;
    const overlay = target.closest('[data-ui-sound-overlay][data-state="open"]');
    const menu = document.querySelector('[role="menu"][data-state="open"]');
    if ((overlay && overlay === target) || (menu && !target.closest('[role="menu"]'))) { unlockSounds(); playSound("close"); }
  };
  const change = (event: Event) => {
    if (!event.isTrusted || !(event.target instanceof HTMLSelectElement) || event.target.disabled) return;
    unlockSounds(); playSound("select");
  };
  const drop = (event: DragEvent) => {
    if (!event.isTrusted) return;
    queueMicrotask(() => { if (event.defaultPrevented) { unlockSounds(); playSound("drop"); } });
  };
  const visibility = () => { if (document.visibilityState === "hidden") disposeSounds(); };
  const preference = (event: StorageEvent) => { if (event.key === "cloudence.ui-sounds.v1") { disposeSounds(); initializeSounds(); } };
  const motionPreference = (event: MediaQueryListEvent) => followReducedMotion(event.matches);
  const pointer = (event: PointerEvent) => { gesture(event); outside(event); };
  document.addEventListener("pointerdown", pointer, { capture: true, passive: true });
  document.addEventListener("pointerover", hover, { capture: true, passive: true });
  document.addEventListener("click", click, true);
  document.addEventListener("keydown", key, true);
  document.addEventListener("change", change, true);
  document.addEventListener("drop", drop, true);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("storage", preference);
  reduced.addEventListener("change", motionPreference);
  return () => {
    document.removeEventListener("pointerdown", pointer, true);
    document.removeEventListener("pointerover", hover, true);
    document.removeEventListener("click", click, true);
    document.removeEventListener("keydown", key, true);
    document.removeEventListener("change", change, true);
    document.removeEventListener("drop", drop, true);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("storage", preference);
    reduced.removeEventListener("change", motionPreference);
    disposeSounds();
  };
}
