"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { cn } from "@/lib/utils"
import { useTheme } from "next-themes"

const Toaster = ({ className, toastOptions, ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme()
  return (
    <Sonner
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="bottom-right"
      richColors
      closeButton
      visibleToasts={3}
      duration={4500}
      offset={16}
      mobileOffset={{ bottom: "max(16px, env(safe-area-inset-bottom))", left: 12, right: 12 }}
      className={cn("toaster group", className)}
      toastOptions={{
        ...toastOptions,
        closeButtonAriaLabel: toastOptions?.closeButtonAriaLabel ?? "Dismiss notification",
        classNames: {
          toast: "app-toast group toast rounded-xl font-poppins shadow-lg",
          description: "break-words text-xs",
          actionButton: "!bg-teal-700 !text-white",
          cancelButton: "!bg-slate-100 !text-slate-700",
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
