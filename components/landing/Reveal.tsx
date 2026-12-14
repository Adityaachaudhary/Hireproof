"use client";

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

/** True once the element has scrolled into view (fires once). */
export function useInView<T extends Element>(threshold = 0.15) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, inView]);

  return { ref, inView };
}

/**
 * Fades and lifts its children in the first time they scroll into view.
 * `delay` (ms) staggers siblings. Motion is skipped for reduced-motion users
 * (globals.css shortens all transitions).
 */
export function Reveal({
  children,
  delay = 0,
  className,
  as: Tag = "div",
  from = "up",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: ElementType;
  from?: "up" | "left" | "right" | "scale";
}) {
  const { ref, inView } = useInView<HTMLElement>();
  const hidden = {
    up: "opacity-0 translate-y-6",
    left: "opacity-0 -translate-x-6",
    right: "opacity-0 translate-x-6",
    scale: "opacity-0 scale-95",
  }[from];

  return (
    <Tag
      ref={ref}
      style={{ transitionDelay: `${delay}ms` } as CSSProperties}
      className={cn(
        "transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)] will-change-transform",
        inView ? "opacity-100 translate-x-0 translate-y-0 scale-100" : hidden,
        className
      )}
    >
      {children}
    </Tag>
  );
}
