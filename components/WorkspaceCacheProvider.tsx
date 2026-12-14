"use client";

import { createContext, useContext, useEffect, useLayoutEffect, type ReactNode, type MouseEvent } from "react";
import { activateWorkspace, connectWorkspaceTabs } from "@/lib/cache/browser-workspace";

const AccountContext = createContext("");

export function WorkspaceCacheProvider({ accountId, children }: { accountId: string; children: ReactNode }) {
  useLayoutEffect(() => { activateWorkspace(accountId); }, [accountId]);
  useEffect(() => connectWorkspaceTabs(), []);
  const navigate = (event: MouseEvent<HTMLDivElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = (event.target as Element).closest("a");
    if (!anchor || anchor.getAttribute("aria-disabled") === "true" || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
    const url = new URL(anchor.href);
    if (url.origin !== window.location.origin || !/^\/(dashboard|documents|images|media|others|starred)$/.test(url.pathname)) return;
    if (url.hash) return;
    // These views live in the persistent layout. History updates avoid a server
    // navigation, so an already-open workspace can navigate its saved views offline.
    event.preventDefault();
    window.history.pushState(null, "", `${url.pathname}${url.search}`);
    document.getElementById("main-content")?.scrollTo(0, 0);
  };
  return <AccountContext.Provider value={accountId}><div className="contents" onClickCapture={navigate}>{children}</div></AccountContext.Provider>;
}

export const useWorkspaceAccount = () => useContext(AccountContext);
