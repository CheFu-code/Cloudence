"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";

export function LandingMobileMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [open]);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        ref={trigger}
        onClick={() => setOpen(!open)}
        className="absolute right-4 top-2.5 inline-flex size-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 sm:top-[18px]"
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      {open && (
        <div
          id="mobile-nav-drawer"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setOpen(false);
          }}
          className="space-y-3 border-t border-slate-200 bg-white px-4 pb-6 pt-2"
        >
          {children}
        </div>
      )}
    </div>
  );
}
