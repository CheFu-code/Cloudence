"use client";

import type { ReactNode } from "react";
import { AnimateUIProvider } from "@animate-ui/react/provider";

export function AppMotionProvider({ children }: { children: ReactNode }) {
  return (
    <AnimateUIProvider tempo={0.85}>
      {children}
    </AnimateUIProvider>
  );
}
