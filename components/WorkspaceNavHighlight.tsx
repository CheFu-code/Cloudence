"use client";

import { cloneElement, useEffect, useRef, useState, type ComponentPropsWithRef, type ReactElement, type PointerEvent, type FocusEvent } from "react";
import { motion } from "motion/react";
import { ReducedMotionConfig, spring, useShouldReduceMotion, useTempoTransition } from "@animate-ui/react/utils/motion";

/** Hover/focus feedback only: route changes and clicks never drive this highlight. */
export function WorkspaceNavHighlight({ children }: { children: ReactElement<ComponentPropsWithRef<"nav">> }) {
    const root = useRef<HTMLElement | null>(null);
    const pointer = useRef<{ x: number; y: number } | null>(null);
    const focused = useRef<HTMLElement | null>(null);
    const target = useRef<HTMLElement | null>(null);
    const frame = useRef(0);
    const [highlight, setHighlight] = useState({ y: 0, visible: false, jump: true });
    const reduced = useShouldReduceMotion();
    const transition = useTempoTransition(spring.highlight);

    const show = (element: HTMLElement | null, force = false) => {
        const link = element?.closest<HTMLElement>(".workspace-nav-link");
        const next = link && root.current?.contains(link) ? link : null;
        if (!force && target.current === next) return;
        target.current = next;
        if (!next || !root.current) {
            setHighlight(previous => previous.visible ? { ...previous, visible: false } : previous);
            return;
        }
        const box = next.getBoundingClientRect();
        const y = box.top - root.current.getBoundingClientRect().top + (box.height - 30) / 2;
        setHighlight(previous => previous.visible && previous.y === y ? previous : { y, visible: true, jump: !previous.visible });
    };
    const followPointer = (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType !== "mouse" || event.buttons || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
        pointer.current = { x: event.clientX, y: event.clientY };
        const link = (event.target as Element).closest<HTMLElement>(".workspace-nav-link");
        // Keep continuity while crossing the small gaps between rows/groups.
        if (link) show(link);
    };
    const reposition = () => {
        if (!target.current && !pointer.current && !focused.current) return;
        if (frame.current) return;
        frame.current = requestAnimationFrame(() => {
            frame.current = 0;
            if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) pointer.current = null;
            const point = pointer.current;
            show(point ? document.elementFromPoint(point.x, point.y) as HTMLElement | null : focused.current, true);
        });
    };
    useEffect(() => {
        // One observer and event-driven frame; no idle animation or polling loop.
        const observer = new ResizeObserver(reposition);
        if (root.current) observer.observe(root.current);
        window.addEventListener("resize", reposition, { passive: true });
        document.addEventListener("scroll", reposition, { capture: true, passive: true });
        return () => {
            observer.disconnect();
            window.removeEventListener("resize", reposition);
            document.removeEventListener("scroll", reposition, true);
            cancelAnimationFrame(frame.current);
        };
        // Callbacks read the current pointer/target through refs.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return <ReducedMotionConfig>{cloneElement(children, {
        ref: root,
        onPointerOver: followPointer,
        onPointerMove: followPointer,
        onPointerLeave: () => { pointer.current = null; show(focused.current); },
        onFocusCapture: (event: FocusEvent<HTMLElement>) => {
            if ((event.target as HTMLElement).matches(":focus-visible")) {
                focused.current = event.target as HTMLElement;
                show(focused.current);
            }
        },
        onBlurCapture: () => { focused.current = null; reposition(); },
        children: <>
            <motion.div aria-hidden="true" className="workspace-nav-highlight" initial={false}
                animate={{ y: highlight.y, opacity: highlight.visible ? 1 : 0 }}
                transition={reduced ? { duration: 0 } : { ...transition, y: highlight.jump ? { duration: 0 } : transition }} />
            {children.props.children}
        </>,
    })}</ReducedMotionConfig>;
}
