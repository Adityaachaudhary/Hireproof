import Link from "next/link";

export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`w-7 h-7 bg-accent text-accent-fg rounded-md flex items-center justify-center font-mono text-sm font-bold shrink-0 ${className}`}
    >
      /
    </span>
  );
}

export function Logo({ href = "/dashboard", hideTextOnMobile = true }: { href?: string; hideTextOnMobile?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2">
      <LogoMark />
      <span
        className={`font-sans font-semibold text-sm tracking-tight text-ink-950 ${
          hideTextOnMobile ? "hidden sm:inline" : ""
        }`}
      >
        Interview Prep Kit
      </span>
    </Link>
  );
}
