"use client";
import { useState, type ReactNode } from "react";
import Image from "next/image";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export function MobileMenuShell({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger aria-label="Open navigation">
        <Image src="/assets/icons/menu.svg" alt="" width={30} height={30} />
      </SheetTrigger>
      <SheetContent className="workspace-mobile-menu shad-sheet flex !h-dvh flex-col gap-0 overflow-hidden px-3 pb-0" aria-describedby={undefined}>
        <SheetTitle className="sr-only">Workspace navigation</SheetTitle>
        <div className="shrink-0 border-b border-slate-100 pr-8">{title}</div>
        <div
          className="workspace-menu-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[max(12px,env(safe-area-inset-bottom))] pt-2"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setOpen(false);
          }}
        >
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}
