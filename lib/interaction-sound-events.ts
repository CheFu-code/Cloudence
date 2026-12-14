import { disposeSounds, followReducedMotion, initializeSounds, playSound, unlockSounds, type InteractionSound } from "./interaction-sounds";

const kinds = new Set<InteractionSound>(["press", "select", "deselect", "open", "close", "star", "unstar", "navigate", "success", "error"]);
function element(event: Event) {
  return event.target instanceof Element ? event.target : null;
}

export function connectInteractionSounds() {
  initializeSounds();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const popupPresses = new WeakSet<Element>();
  const gesture = (event: Event) => {
    if (!event.isTrusted || (typeof PointerEvent !== "undefined" && event instanceof PointerEvent && event.button !== 0)) return;
    const target = element(event)?.closest('button, a[href], input[type="checkbox"], [role="menuitem"], [role="switch"]');
    if (!target || target.closest('[disabled], [aria-disabled="true"], [inert]')) return;
    unlockSounds();
    // Radix opens on pointer/key down, before click; cue its entrance, not its updated state.
    if (target.hasAttribute("aria-haspopup") && !target.closest('[data-ui-sound="none"]')) {
      popupPresses.add(target);
      playSound(target.getAttribute("aria-expanded") === "true" ? "close" : "open");
    }
  };
  const click = (event: MouseEvent) => {
    if (!event.isTrusted || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const target = element(event)?.closest<HTMLElement>('button, a[href], input[type="checkbox"], [role="menuitem"], [role="switch"], [data-ui-sound]');
    if (!target || target.closest('[disabled], [aria-disabled="true"], [inert], [data-ui-sound="none"]')) return;
    const explicit = target.dataset.uiSound as InteractionSound | undefined;
    if (explicit && kinds.has(explicit)) { playSound(explicit); return; }
    if (target instanceof HTMLInputElement && target.type === "checkbox") {
      playSound(target.checked ? "select" : "deselect");
    } else if (target.hasAttribute("aria-haspopup")) {
      if (popupPresses.has(target)) { popupPresses.delete(target); return; }
      playSound(target.getAttribute("aria-expanded") === "true" ? "close" : "open");
    } else if (target.getAttribute("role") === "menuitem") {
      playSound("press");
    } else if (target instanceof HTMLAnchorElement && !target.hasAttribute("download") && (!target.target || target.target === "_self")) {
      const url = new URL(target.href, window.location.href);
      if (url.origin === window.location.origin && !url.hash && `${url.pathname}${url.search}` !== `${window.location.pathname}${window.location.search}`) playSound("navigate");
    }
  };
  const key = (event: KeyboardEvent) => {
    if (event.repeat || !event.isTrusted) return;
    if (event.key === "Enter" || event.key === " ") gesture(event);
    if (event.key === "Escape" && document.querySelector('[role="dialog"][data-state="open"], [role="menu"][data-state="open"]')) {
      unlockSounds();
      playSound("close");
    }
  };
  const visibility = () => { if (document.visibilityState === "hidden") disposeSounds(); };
  const preference = (event: StorageEvent) => { if (event.key === "cloudence.ui-sounds.v1") { disposeSounds(); initializeSounds(); } };
  const motionPreference = (event: MediaQueryListEvent) => followReducedMotion(event.matches);
  document.addEventListener("pointerdown", gesture, { capture: true, passive: true });
  document.addEventListener("click", click, true);
  document.addEventListener("keydown", key, true);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("storage", preference);
  reduced.addEventListener("change", motionPreference);
  return () => {
    document.removeEventListener("pointerdown", gesture, true);
    document.removeEventListener("click", click, true);
    document.removeEventListener("keydown", key, true);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("storage", preference);
    reduced.removeEventListener("change", motionPreference);
    disposeSounds();
  };
}
