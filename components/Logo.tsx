import Link from "next/link";

export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`w-6 h-6 border-2 border-ink-950 rounded-sm flex items-center justify-center font-mono text-xs font-bold ${className}`}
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
