import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { buttonClass } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-paper relative overflow-hidden">
      <div className="absolute inset-0 bg-dots opacity-50" />
      <div className="relative text-center max-w-md animate-fade-up">
        <Link href="/" className="inline-flex items-center gap-2 mb-10">
          <LogoMark />
          <span className="font-sans font-semibold tracking-tight text-ink-950">Interview Prep Kit</span>
        </Link>
        <p className="font-mono text-6xl font-medium text-ink-950 mb-4">404</p>
        <h1 className="font-sans text-xl font-semibold text-ink-950 mb-2">This page isn&apos;t in the file</h1>
        <p className="text-sm text-ink-600 font-serif mb-8">
          The kit or page you&apos;re looking for doesn&apos;t exist, was deleted, or isn&apos;t ready yet.
        </p>
        <div className="flex justify-center gap-2">
          <Link href="/dashboard" className={buttonClass()}>
            Go to your kits
          </Link>
          <Link href="/kits/new" className={buttonClass("secondary")}>
            New kit
          </Link>
        </div>
      </div>
    </main>
  );
}
