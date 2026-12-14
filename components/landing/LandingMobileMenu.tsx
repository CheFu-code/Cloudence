"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import {
  scale,
  transition as motionTransition,
  useTempoTransition,
} from "@animate-ui/react/utils/motion";
import PresenceSurface, { PresenceGroup } from "@/components/PresenceSurface";

export function LandingMobileMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuTransition = useTempoTransition(motionTransition.menu);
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
        className="absolute right-4 top-3.5 inline-flex size-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 md:top-[22px]"
        aria-label={open ? "Close navigation" : "Open navigation"}
        aria-expanded={open}
        aria-controls="mobile-nav-drawer"
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      <PresenceGroup initial={false}>
        {open && (
          <PresenceSurface
            key="mobile-nav-drawer"
            id="mobile-nav-drawer"
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("a")) setOpen(false);
            }}
            className="space-y-3 border-t border-slate-200 bg-white px-4 pb-6 pt-2"
            style={{ transformOrigin: "top right" }}
            initial={{ opacity: 0, scale: scale.menu }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{
              opacity: 0,
              scale: scale.menu,
              transition: menuTransition,
            }}
            transition={menuTransition}
            onExitStart={() => trigger.current?.focus()}
          >
            {children}
          </PresenceSurface>
        )}
      </PresenceGroup>
    </div>
  );
}
