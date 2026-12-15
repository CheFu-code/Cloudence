"use client";

import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";

const DISMISSED_KEY = "cloudence.sidebar-tip.dismissed.v1";

export function SidebarTip({ title, children }: { title: ReactNode; children: ReactNode }) {
    // Start hidden so a previously dismissed tip never flashes during hydration.
    const [dismissed, setDismissed] = useState(true);
    useEffect(() => {
        try { setDismissed(window.localStorage.getItem(DISMISSED_KEY) === "1"); }
        catch { setDismissed(false); }
    }, []);

    const dismiss = () => {
        setDismissed(true);
        try { window.localStorage.setItem(DISMISSED_KEY, "1"); }
        catch { /* The card still closes when browser storage is unavailable. */ }
    };
    if (dismissed) return null;

    return (
        <div className="hidden rounded-xl border border-teal-100 bg-teal-50/70 p-3 lg:block">
            <div className="flex items-center justify-between gap-2">
                {title}
                <button
                    type="button"
                    aria-label="Dismiss sidebar tip"
                    data-ui-sound="close"
                    onClick={dismiss}
                    className="flex size-6 shrink-0 items-center justify-center rounded-md text-teal-700/70 hover:bg-teal-100 hover:text-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                    <X className="size-3.5" aria-hidden="true" />
                </button>
            </div>
            {children}
        </div>
    );
}
