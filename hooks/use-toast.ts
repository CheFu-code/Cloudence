"use client"

import type { ReactNode } from "react"
import { toast as sonner, type ExternalToast } from "sonner"
import { playSound } from "@/lib/interaction-sounds"

type FeedbackType = "success" | "error" | "info" | "warning" | "loading" | "message"
type Feedback = ExternalToast & {
  title?: ReactNode
  type?: FeedbackType
  variant?: "default" | "destructive"
}

function show({ title, type, variant, className, ...options }: Feedback) {
  const kind = variant === "destructive" || className?.split(/\s+/).includes("error-toast")
    ? "error" : type ?? (options.duration === Infinity ? "loading" : "success")
  if (kind === "error") playSound("error")
  else if (kind === "success") playSound("success")
  return sonner[kind](title, {
    duration: 4500,
    ...options,
    // Legacy callers still signal errors with this class; Sonner owns error styling.
    className: className?.split(/\s+/).filter(name => name !== "error-toast").join(" "),
  })
}

/** Thin compatibility API: Sonner owns rendering, state, timers and subscriptions. */
function toast(props: Feedback) {
  let current = props
  const id = show(current)
  return {
    id,
    dismiss: () => sonner.dismiss(id),
    update: (patch: Partial<Feedback>) => {
      current = { ...current, ...patch, id }
      show(current)
    },
  }
}

// Stable functions, with no per-consumer state or toast-list subscription.
const feedback = { toast, dismiss: sonner.dismiss }
function useToast() { return feedback }

export { useToast, toast }
