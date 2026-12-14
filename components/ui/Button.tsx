import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const base =
  "inline-flex items-center justify-center gap-2 font-sans font-medium tracking-tight rounded transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none select-none whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-accent-fg border border-accent shadow-sm hover:bg-accent-hover hover:border-accent-hover",
  secondary: "bg-surface text-ink-950 border border-ink-200 shadow-sm hover:bg-ink-100 hover:border-ink-300",
  ghost: "bg-transparent text-ink-700 border border-transparent hover:bg-ink-100 hover:text-ink-950",
  danger: "bg-surface text-danger border border-danger/40 hover:bg-danger-soft hover:border-danger/60",
};

const sizes: Record<Size, string> = {
  sm: "text-sm px-3 py-1.5",
  md: "text-sm px-4 py-2",
  lg: "text-base px-5 py-3 rounded-md",
};

/** Button styling for non-button elements (e.g. a Next <Link> that should look like a button). */
export function buttonClass(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    return <button ref={ref} className={buttonClass(variant, size, className)} {...props} />;
  }
);
Button.displayName = "Button";

/** Small inline spinner — a rotating ring in the current text colour. */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block w-3.5 h-3.5 rounded-full border-2 border-current border-r-transparent animate-spin",
        className
      )}
    />
  );
}
