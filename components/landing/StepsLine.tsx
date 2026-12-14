"use client";

import { useInView } from "@/components/landing/Reveal";
import { cn } from "@/lib/utils/cn";

/** The line joining the "How it works" steps; fills with the accent colour when scrolled into view. */
export function StepsLine() {
  const { ref, inView } = useInView<HTMLDivElement>(0.5);
  return (
    <div ref={ref} aria-hidden className="hidden md:block absolute top-5 left-[16%] right-[16%] h-0.5">
      <div className="absolute inset-0 border-t-2 border-dashed border-ink-200" />
      <div
        className={cn(
          "absolute inset-y-0 left-0 right-0 -top-px h-0.5 bg-accent origin-left transition-transform duration-[1400ms] ease-[cubic-bezier(0.6,0,0.2,1)] delay-300",
          inView ? "scale-x-100" : "scale-x-0"
        )}
      />
    </div>
  );
}
