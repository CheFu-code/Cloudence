import type { InteractionSound } from "./interaction-sounds";

export const SOUND_TARGET = 'button, a[href], summary, input[type="checkbox"], input[type="radio"], [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="switch"], [role="tab"], [role="option"], [data-ui-sound]';
const kinds = new Set<InteractionSound>(["hover", "press", "select", "deselect", "open", "close", "star", "unstar", "navigate", "remove", "drop", "success", "error"]);

export function soundForTarget(target: HTMLElement): InteractionSound | null {
    const explicit = target.dataset.uiSound;
    if (explicit === "none") return null;
    if (explicit && kinds.has(explicit as InteractionSound)) return explicit as InteractionSound;
    if (target.hasAttribute("aria-haspopup") || target.hasAttribute("aria-expanded")) return target.getAttribute("aria-expanded") === "true" ? "close" : "open";
    if (target.tagName === "SUMMARY") return target.parentElement?.hasAttribute("open") ? "close" : "open";
    if (target instanceof HTMLInputElement) return target.checked ? "select" : "deselect";
    const role = target.getAttribute("role");
    if (role === "switch" || role === "menuitemcheckbox") return target.getAttribute("aria-checked") === "true" ? "deselect" : "select";
    if (role === "tab") return target.getAttribute("aria-selected") === "true" ? null : "select";
    if (role === "option" || role === "menuitemradio") return "select";
    if (target instanceof HTMLAnchorElement) {
        if (target.hasAttribute("download")) return "press";
        const url = new URL(target.href, window.location.href);
        return url.href !== window.location.href ? "navigate" : null;
    }
    const label = (target.getAttribute("aria-label") || target.getAttribute("title") || target.textContent || "").trim().slice(0, 160);
    if (/^(?:close|dismiss|cancel|clear|back\b|go back\b)/i.test(label) || /^[x×✕✖]$/i.test(label)) return "close";
    if (/^(?:remove|delete|unpin|unstar)\b/i.test(label)) return "remove";
    if (/^(?:open|show|more|expand|new folder|create.*folder)\b/i.test(label)) return "open";
    return "press";
}
