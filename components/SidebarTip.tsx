"use client";

import { useState, type ReactNode } from "react";
import { X } from "lucide-react";

export function SidebarTip({ title, children }: { title: ReactNode; children: ReactNode }) {
    const [dismissed, setDismissed] = useState(false);
    if (dismissed) return null;

    return (
        <div className="hidden rounded-xl border border-teal-100 bg-teal-50/70 p-3 lg:block">
            <div className="flex items-center justify-between gap-2">
                {title}
                <button
                    type="button"
                    aria-label="Dismiss sidebar tip"
                    data-ui-sound="close"
                    onClick={() => setDismissed(true)}
                    className="flex size-6 shrink-0 items-center justify-center rounded-md text-teal-700/70 hover:bg-teal-100 hover:text-teal-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                    <X className="size-3.5" aria-hidden="true" />
                </button>
            </div>
            {children}
        </div>
    );
}
