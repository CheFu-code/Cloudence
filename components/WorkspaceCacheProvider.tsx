"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useRef, type ReactNode, type MouseEvent } from "react";
import { activateWorkspace, connectWorkspaceTabs } from "@/lib/cache/browser-workspace";
import { isCachedWorkspacePath } from "@/lib/cache/workspace-paths";

const AccountContext = createContext("");

export function WorkspaceCacheProvider({ accountId, children }: { accountId: string; children: ReactNode }) {
  const intent = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelIntent = () => { clearTimeout(intent.current); intent.current = undefined; };
  const prefetch = (target: EventTarget | null) => {
    cancelIntent();
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a");
    if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self") || anchor.getAttribute("aria-disabled") === "true") return;
    const url = new URL(anchor.href);
    if (url.origin !== window.location.origin || !isCachedWorkspacePath(url.pathname) || url.hash) return;
    intent.current = setTimeout(() => {
      import("@/lib/cache/prefetch-workspace").then(module => module.prefetchWorkspaceHref(url.href)).catch(() => undefined);
    }, 120);
  };
  useEffect(() => () => clearTimeout(intent.current), []);
  useLayoutEffect(() => { activateWorkspace(accountId); }, [accountId]);
  useEffect(() => connectWorkspaceTabs(), []);
  const navigate = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as Element).closest("a");
    if (!anchor || anchor.getAttribute("aria-disabled") === "true" || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
    const url = new URL(anchor.href);
    if (url.origin !== window.location.origin || !isCachedWorkspacePath(url.pathname)) return;
    if (url.hash) return;
    // These views live in the persistent layout. History updates avoid a server
    // navigation, so an already-open workspace can navigate its saved views offline.
    event.preventDefault();
    window.history.pushState(null, "", `${url.pathname}${url.search}`);
    document.getElementById("main-content")?.scrollTo(0, 0);
  };
  return <AccountContext.Provider value={accountId}><div className="contents" onClickCapture={navigate}
    onPointerOverCapture={event => { if (event.pointerType !== "touch") prefetch(event.target); }}
    onPointerOutCapture={cancelIntent} onFocusCapture={event => prefetch(event.target)} onBlurCapture={cancelIntent}
    onTouchStartCapture={event => prefetch(event.target)}>{children}</div></AccountContext.Provider>;
}

export const useWorkspaceAccount = () => useContext(AccountContext);
