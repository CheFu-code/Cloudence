"use client";

import {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type FocusEvent,
} from "react";
import {
  AnimatePresence,
  motion,
  useIsPresent,
  type HTMLMotionProps,
} from "motion/react";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";

type Props = HTMLMotionProps<"div"> & {
  onExitStart?: (element: HTMLDivElement) => void;
};

type PresenceGroupProps = ComponentProps<typeof AnimatePresence>;

export function PresenceGroup(props: PresenceGroupProps) {
  return (
    <ReducedMotionConfig>
      <AnimatePresence {...props} />
    </ReducedMotionConfig>
  );
}

export function focusAdjacentPresenceItem(
  element: HTMLElement,
  fallback?: HTMLElement | null,
) {
  const siblings = Array.from(element.parentElement?.children || []);
  const index = siblings.indexOf(element);
  const candidates = [
    ...siblings.slice(index + 1),
    ...siblings.slice(0, index).reverse(),
  ];

  for (const candidate of candidates) {
    if (
      candidate.hasAttribute("inert") ||
      candidate.getAttribute("data-presence") === "exiting"
    ) {
      continue;
    }
    const target = candidate.querySelector<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (target) {
      target.focus();
      return;
    }
  }

  (fallback || document.querySelector<HTMLElement>("[data-files-heading]"))?.focus();
}

const PresenceSurface = forwardRef<HTMLDivElement, Props>(
  function PresenceSurface(
    {
      children,
      onExitStart,
      onFocusCapture,
      onBlurCapture,
      "aria-hidden": ariaHidden,
      ...props
    },
    forwardedRef,
  ) {
    const present = useIsPresent();
    const element = useRef<HTMLDivElement | null>(null);
    const wasPresent = useRef(present);
    const hadFocus = useRef(false);

    const setRef = useCallback(
      (node: HTMLDivElement | null) => {
        element.current = node;
      },
      [],
    );
    useImperativeHandle(forwardedRef, () => element.current!, []);

    useLayoutEffect(() => {
      const node = element.current;
      if (!node) return;

      node.inert = !present;
      if (present) {
        wasPresent.current = true;
        return;
      }

      if (wasPresent.current && hadFocus.current) onExitStart?.(node);
      hadFocus.current = false;
      wasPresent.current = false;
    }, [present, onExitStart]);

    const handleFocusCapture = (event: FocusEvent<HTMLDivElement>) => {
      if (present) hadFocus.current = true;
      onFocusCapture?.(event);
    };

    const handleBlurCapture = (event: FocusEvent<HTMLDivElement>) => {
      onBlurCapture?.(event);
      if (
        present &&
        !event.currentTarget.contains(event.relatedTarget as Node | null)
      ) {
        hadFocus.current = false;
      }
    };

    return (
      <motion.div
        {...props}
        ref={setRef}
        aria-hidden={present ? ariaHidden : true}
        data-presence={present ? "present" : "exiting"}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
      >
        {children}
      </motion.div>
    );
  },
);

PresenceSurface.displayName = "PresenceSurface";

export default PresenceSurface;
