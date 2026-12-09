import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LogoMark } from "@/components/Logo";
import { buttonClass } from "@/components/ui/Button";

/**
 * Signed-in users go straight to their dashboard (unchanged behaviour).
 * Everyone else sees a short landing page explaining the product before
 * being asked to sign in.
 */
export default async function RootPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      {/* Nav */}
      <header className="h-14 border-b border-ink-200 bg-surface/80 backdrop-blur sticky top-0 z-40">
        <div className="max-w-6xl mx-auto h-full px-4 md:px-6 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <LogoMark />
            <span className="font-sans font-semibold text-sm tracking-tight text-ink-950">Interview Prep Kit</span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link href="/login" className={buttonClass("ghost", "sm")}>
              Sign in
            </Link>
            <Link href="/login?mode=signup" className={buttonClass("primary", "sm")}>
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-ink-200">
          <div className="absolute inset-0 bg-dots opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
          <div className="relative max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
            <div className="animate-fade-up">
              <p className="inline-flex items-center gap-2 text-xs font-mono text-ink-600 border border-ink-300 bg-surface rounded-sm px-2 py-1 mb-6">
                <span aria-hidden>●</span> Job post in, study plan out
              </p>
              <h1 className="font-serif text-4xl md:text-5xl leading-[1.1] text-ink-950 tracking-tight">
                Walk into every interview <em className="italic">prepared</em>, not guessing.
              </h1>
              <p className="mt-5 text-base md:text-lg text-ink-600 font-serif leading-relaxed max-w-lg">
                Paste a job description and the company&apos;s website. Get a researched company brief, a question bank
                mapped to every requirement, flashcards, and a day-by-day plan for the time you have left.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/login?mode=signup" className={buttonClass("primary", "lg")}>
                  Build my first kit →
                </Link>
                <Link href="/login" className={buttonClass("secondary", "lg")}>
                  I have an account
                </Link>
              </div>
              <p className="mt-4 text-xs font-mono text-ink-500">Free · email sign-up · no card required</p>
            </div>

            <KitPreview />
          </div>
        </section>

        {/* How it works */}
        <section className="max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-20">
          <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-2">How it works</p>
          <h2 className="font-sans text-2xl md:text-3xl font-semibold text-ink-950 tracking-tight mb-10">
            Three steps, about two minutes.
          </h2>
          <ol className="grid md:grid-cols-3 gap-4">
            {[
              {
                n: "01",
                title: "Paste the posting",
                body: "Drop in the job description, the company URL, and how many days you have until the interview.",
              },
              {
                n: "02",
                title: "We research & generate",
                body: "The kit reads the company site and public interview discussion, extracts every requirement, and writes questions that cover them.",
              },
              {
                n: "03",
                title: "Edit, study, practice",
                body: "Tweak anything, follow the daily schedule, and drill flashcards — the ones you're least sure about come up first.",
              },
            ].map((step) => (
              <li key={step.n} className="bg-surface border border-ink-200 rounded p-6">
                <span className="font-mono text-xs text-ink-400">{step.n}</span>
                <p className="font-sans font-semibold text-ink-950 mt-3 mb-2">{step.title}</p>
                <p className="text-sm font-serif text-ink-600 leading-relaxed">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* What's in a kit */}
        <section className="border-y border-ink-200 bg-surface">
          <div className="max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-20">
            <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-2">
              What&apos;s in a kit
            </p>
            <h2 className="font-sans text-2xl md:text-3xl font-semibold text-ink-950 tracking-tight mb-10">
              Everything you&apos;d build yourself, if you had the time.
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-ink-200 border border-ink-200 rounded overflow-hidden">
              {[
                { glyph: "§", title: "Company brief", body: "What they do and what they look for, with sources." },
                { glyph: "?", title: "Question bank", body: "Technical, behavioural, system design and company fit — each tied to a requirement." },
                { glyph: "▤", title: "Flashcards", body: "Bite-size recall cards with confidence tracking." },
                { glyph: "◷", title: "Study schedule", body: "Questions spread across the days you actually have." },
              ].map((f) => (
                <div key={f.title} className="bg-surface p-6">
                  <span className="w-8 h-8 border border-ink-950 rounded-sm flex items-center justify-center font-mono text-sm text-ink-950">
                    {f.glyph}
                  </span>
                  <p className="font-sans font-semibold text-ink-950 mt-4 mb-1">{f.title}</p>
                  <p className="text-sm font-serif text-ink-600 leading-relaxed">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-20 text-center">
          <h2 className="font-serif text-3xl md:text-4xl text-ink-950 tracking-tight">Your next interview is coming.</h2>
          <p className="mt-3 text-ink-600 font-serif">Start preparing for it properly.</p>
          <Link href="/login?mode=signup" className={buttonClass("primary", "lg", "mt-8")}>
            Create a free account
          </Link>
        </section>
      </main>

      <footer className="border-t border-ink-200 py-6">
        <div className="max-w-6xl mx-auto px-4 md:px-6 flex items-center justify-between text-xs font-mono text-ink-500">
          <span>Interview Prep Kit</span>
          <span>Built with Next.js · Supabase · Groq</span>
        </div>
      </footer>
    </div>
  );
}

/** A static, illustrative preview of what a generated kit looks like. */
function KitPreview() {
  return (
    <div className="relative animate-fade-up [animation-delay:120ms]" aria-hidden>
      <div className="absolute -inset-3 border border-dashed border-ink-300 rounded rotate-[1.5deg]" />
      <div className="relative bg-surface border border-ink-200 rounded shadow-[0_20px_60px_-24px_rgba(0,0,0,0.35)] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-ink-200">
          <div>
            <p className="font-sans font-semibold text-sm text-ink-950">Senior Frontend Engineer</p>
            <p className="text-xs font-serif text-ink-500">Example company</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-sans font-medium px-2 py-0.5 rounded-sm bg-ink-950 text-paper">
            ● Ready
          </span>
        </div>
        <div className="flex gap-4 px-4 border-b border-ink-200 text-xs font-sans">
          {["Brief", "Role", "Questions", "Flashcards", "Schedule"].map((t, i) => (
            <span key={t} className={`py-2 -mb-px border-b-2 ${i === 2 ? "border-ink-950 text-ink-950 font-medium" : "border-transparent text-ink-400"}`}>
              {t}
            </span>
          ))}
        </div>
        <div className="p-4 space-y-3">
          {[
            { id: "q1", text: "Walk me through how you'd reduce the bundle size of a large React app.", d: 3 },
            { id: "q2", text: "Tell me about a time you pushed back on a product decision.", d: 2 },
            { id: "q3", text: "Design a real-time collaborative text editor.", d: 3 },
          ].map((q) => (
            <div key={q.id} className="border border-ink-200 rounded p-3">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="font-mono text-xs text-ink-500">{q.id}</span>
                <span className="text-[10px] font-sans font-medium bg-ink-950 text-paper px-1.5 py-0.5 rounded-sm">must-have</span>
                <span className="ml-auto inline-flex gap-0.5">
                  {[1, 2, 3].map((n) => (
                    <span key={n} className={`w-1.5 h-1.5 rounded-full ${n <= q.d ? "bg-ink-950" : "bg-ink-200"}`} />
                  ))}
                </span>
              </div>
              <p className="text-sm font-serif text-ink-800">{q.text}</p>
            </div>
          ))}
          <div className="flex items-center gap-3 pt-1">
            <span className="text-xs font-mono text-ink-500 w-20">coverage</span>
            <div className="flex-1 h-1.5 bg-ink-100 rounded-full overflow-hidden">
              <div className="h-full w-full bg-ink-950" />
            </div>
            <span className="text-xs font-mono text-ink-700">100%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
