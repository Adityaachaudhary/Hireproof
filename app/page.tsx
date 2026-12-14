import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarCheck,
  Check,
  FileSearch,
  Layers,
  LayoutGrid,
  ListChecks,
  Mic,
  MousePointerClick,
  ShieldCheck,
  Target,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { LogoMark } from "@/components/Logo";
import { buttonClass } from "@/components/ui/Button";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { Reveal } from "@/components/landing/Reveal";
import { CountUp } from "@/components/landing/CountUp";
import { KitDemo } from "@/components/landing/KitDemo";
import { StepsLine } from "@/components/landing/StepsLine";

/**
 * Signed-in users go straight to their dashboard (unchanged behaviour).
 * Everyone else sees a landing page explaining the product before being
 * asked to sign in.
 */
export default async function RootPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        <Hero />
        <TrustStrip />
        <Features />
        <HowItWorks />
        <Difference />
        <FinalCta />
      </main>

      <footer className="border-t border-ink-200 bg-surface">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 flex flex-col sm:flex-row gap-3 items-center justify-between text-xs font-sans text-ink-500">
          <span className="flex items-center gap-2">
            <LogoMark className="w-6 h-6 text-xs" />
            <span className="font-semibold text-ink-700">Interview Prep Kit</span>
          </span>
          <span className="font-mono">Built with Next.js · Supabase · Groq</span>
        </div>
      </footer>
    </div>
  );
}

function SiteHeader() {
  return (
    <header className="h-16 border-b border-ink-200 bg-surface/85 backdrop-blur-md sticky top-0 z-40">
      <div className="max-w-6xl mx-auto h-full px-4 md:px-6 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <LogoMark />
          <span className="font-sans font-semibold tracking-tight text-ink-950 truncate">Interview Prep Kit</span>
        </Link>
        <nav className="hidden md:flex items-center gap-7 text-sm font-sans text-ink-600">
          <a href="#features" className="hover:text-ink-950 transition-colors">Features</a>
          <a href="#how" className="hover:text-ink-950 transition-colors">How it works</a>
          <a href="#why" className="hover:text-ink-950 transition-colors">Why us</a>
        </nav>
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <Link href="/login" className={buttonClass("ghost", "sm", "hidden sm:inline-flex")}>
            Sign in
          </Link>
          <Link href="/login?mode=signup" className={buttonClass("primary", "sm")}>
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-dots opacity-70 [mask-image:linear-gradient(to_bottom,black_30%,transparent)]" aria-hidden />
      <div className="relative max-w-6xl mx-auto px-4 md:px-6 pt-14 pb-16 md:pt-24 md:pb-24 grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
        <div>
          <p className="animate-fade-up inline-flex items-center gap-2 text-xs font-sans font-medium text-accent-ink bg-accent-soft border border-accent/25 rounded-full pl-1.5 pr-3 py-1 mb-6">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-accent text-accent-fg">
              <Target className="w-3 h-3" strokeWidth={2.5} aria-hidden />
            </span>
            Job post in, study plan out
          </p>
          <h1 className="font-sans text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold leading-[1.05] tracking-tight text-ink-950">
            <span className="sr-only">Walk into every interview prepared, not guessing.</span>
            <span aria-hidden>
              {["Walk", "into", "every", "interview"].map((w, i) => (
                <span key={w} className="animate-word mr-[0.25em]" style={{ animationDelay: `${80 + i * 90}ms` }}>
                  {w}
                </span>
              ))}
              <span className="relative whitespace-nowrap text-accent animate-word" style={{ animationDelay: "440ms" }}>
                prepared
                <svg viewBox="0 0 200 12" className="absolute left-0 -bottom-1.5 w-full h-2.5 text-accent/40" preserveAspectRatio="none">
                  <path className="animate-draw" d="M2 9 C 50 2, 150 2, 198 7" stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
                </svg>
              </span>
              <span className="animate-word mr-[0.25em]" style={{ animationDelay: "530ms" }}>,</span>
              {["not", "guessing."].map((w, i) => (
                <span key={w} className="animate-word mr-[0.25em]" style={{ animationDelay: `${620 + i * 90}ms` }}>
                  {w}
                </span>
              ))}
            </span>
          </h1>
          <p className="animate-fade-up [animation-delay:700ms] mt-6 text-base md:text-lg text-ink-600 font-serif leading-relaxed max-w-xl">
            Paste a job description and the company&apos;s website. Get a researched company brief, questions mapped
            to every requirement, flashcards, mock interviews with feedback, and a day-by-day plan for the time you
            have left.
          </p>
          <div className="animate-fade-up [animation-delay:850ms] mt-8 flex flex-col sm:flex-row sm:items-center gap-3">
            <Link href="/login?mode=signup" className={buttonClass("primary", "lg", "group hover:-translate-y-0.5 hover:shadow-pop transition-all")}>
              Build my first kit
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
            <Link href="/login" className={buttonClass("secondary", "lg")}>
              I have an account
            </Link>
          </div>
          <ul className="animate-fade-up [animation-delay:1000ms] mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm font-sans text-ink-500">
            {["Free to use", "Email sign-up", "No card required"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check className="w-4 h-4 text-success" strokeWidth={2.2} aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <KitDemo />
          <p className="hidden lg:flex items-center justify-center gap-1.5 mt-12 text-xs font-sans text-ink-400">
            <MousePointerClick className="w-3.5 h-3.5" aria-hidden /> Click the tabs to explore a kit
          </p>
        </div>
      </div>
    </section>
  );
}

function TrustStrip() {
  const stats = [
    { value: <CountUp to={100} suffix="%" />, label: "of requirements covered by questions" },
    { value: <CountUp to={2} prefix="~" suffix=" min" duration={900} />, label: "from job post to full kit" },
    { value: <CountUp to={4} duration={900} />, label: "question types: technical, behavioural, design, fit" },
    { value: "Daily", label: "spaced-repetition review queue" },
  ];
  return (
    <section className="border-y border-ink-200 bg-surface">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 100}>
            <p className="font-sans text-2xl md:text-3xl font-semibold text-ink-950 tracking-tight">{s.value}</p>
            <p className="mt-1 text-sm font-serif text-ink-500 leading-snug">{s.label}</p>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const FEATURES = [
  { Icon: Building2, title: "Company brief", body: "What they do and what they look for — researched from their site, with sources." },
  { Icon: ListChecks, title: "Question bank", body: "Technical, behavioural, system design and company-fit questions, each tied to a requirement." },
  { Icon: FileSearch, title: "Resume fit", body: "See which requirements your CV covers strongly, partly, or not at all — with quoted evidence." },
  { Icon: Mic, title: "Mock interview", body: "Answer by typing or voice and get a score, missed points, a STAR check and a follow-up." },
  { Icon: BookOpen, title: "Story bank", body: "Write your career stories once; we suggest which one answers which behavioural question." },
  { Icon: Layers, title: "Flashcards", body: "Bite-size recall cards scheduled with spaced repetition, right before you'd forget them." },
  { Icon: CalendarCheck, title: "Study schedule", body: "Questions spread across the days you actually have, counting down to your interview." },
  { Icon: LayoutGrid, title: "Application tracker", body: "Every application on one board — from saved to offer — each linked to its prep kit." },
];

function Features() {
  return (
    <section id="features" className="scroll-mt-20 max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-24">
      <Reveal>
      <SectionHeading
        eyebrow="Everything in one kit"
        title="Everything you'd build yourself, if you had the time."
        body="One job post becomes a complete, editable preparation workspace."
      />
      </Reveal>
      <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {FEATURES.map(({ Icon, title, body }, i) => (
          <Reveal key={title} delay={(i % 4) * 90 + Math.floor(i / 4) * 120}>
            <div className="group h-full bg-surface border border-ink-200 rounded-lg p-5 shadow-card hover:border-accent/50 hover:-translate-y-1 hover:shadow-pop transition-all duration-300">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-accent-soft text-accent group-hover:bg-accent group-hover:text-accent-fg group-hover:-rotate-6 group-hover:scale-110 transition-all duration-300">
                <Icon className="w-5 h-5" strokeWidth={1.8} aria-hidden />
              </span>
              <p className="font-sans font-semibold text-ink-950 mt-4 mb-1.5">{title}</p>
              <p className="text-sm font-serif text-ink-600 leading-relaxed">{body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { n: "1", title: "Paste the posting", body: "Drop in the job description, the company URL, and how many days you have until the interview." },
    { n: "2", title: "We research & generate", body: "The kit reads the company site and public interview discussion, extracts every requirement, and writes questions that cover them." },
    { n: "3", title: "Practise until ready", body: "Follow the daily plan, drill flashcards, rehearse answers in mock interviews, and track every application." },
  ];
  return (
    <section id="how" className="scroll-mt-20 bg-surface border-y border-ink-200">
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-24">
        <Reveal>
          <SectionHeading eyebrow="How it works" title="Three steps, about two minutes." />
        </Reveal>
        <ol className="mt-12 grid md:grid-cols-3 gap-8 md:gap-6 relative">
          <StepsLine />
          {steps.map((step, i) => (
            <Reveal as="li" key={step.n} delay={200 + i * 250} from="scale" className="relative text-center md:px-4 group">
              <span className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-accent text-accent-fg font-sans font-semibold ring-8 ring-surface group-hover:scale-110 transition-transform">
                {step.n}
              </span>
              <p className="font-sans font-semibold text-lg text-ink-950 mt-5 mb-2">{step.title}</p>
              <p className="text-sm font-serif text-ink-600 leading-relaxed max-w-xs mx-auto">{step.body}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Difference() {
  const rows = [
    { label: "Researches the actual company", us: true, them: false },
    { label: "Every requirement mapped to a question", us: true, them: false },
    { label: "Checks your resume against the role", us: true, them: false },
    { label: "Scores your practice answers", us: true, them: false },
    { label: "Saved, editable kit with a study plan", us: true, them: false },
  ];
  return (
    <section id="why" className="scroll-mt-20 max-w-6xl mx-auto px-4 md:px-6 py-16 md:py-24 grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
      <Reveal from="left">
        <SectionHeading
          align="left"
          eyebrow="Why not just ask a chatbot?"
          title="Generic advice won't get you the offer."
          body="A chat answer forgets you the moment you close the tab. A prep kit is built around this company, this role and your background — and it remembers what you've practised."
        />
        <p className="mt-6 flex items-center gap-2 text-sm font-sans text-ink-600">
          <ShieldCheck className="w-4 h-4 text-success" strokeWidth={2} aria-hidden />
          Your kits, resumes and answers are private to your account.
        </p>
      </Reveal>
      <Reveal from="right" delay={150} className="bg-surface border border-ink-200 rounded-xl shadow-card overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto] text-xs font-sans font-semibold uppercase tracking-widest text-ink-400 border-b border-ink-200 bg-ink-100/60">
          <span className="px-5 py-3">Capability</span>
          <span className="px-4 py-3 text-accent text-center w-24">Prep Kit</span>
          <span className="px-4 py-3 text-center w-24">Chatbot</span>
        </div>
        {rows.map((r, i) => (
          <Reveal key={r.label} delay={300 + i * 110} className="grid grid-cols-[1fr_auto_auto] items-center border-b border-ink-100 last:border-b-0 text-sm hover:bg-ink-100/50 transition-colors">
            <span className="px-5 py-3.5 font-sans text-ink-800">{r.label}</span>
            <span className="w-24 flex justify-center">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-success-soft text-success">
                <Check className="w-3.5 h-3.5" strokeWidth={2.6} aria-label="Yes" />
              </span>
            </span>
            <span className="w-24 flex justify-center text-ink-400 font-mono" aria-label="No">—</span>
          </Reveal>
        ))}
      </Reveal>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="max-w-6xl mx-auto px-4 md:px-6 pb-16 md:pb-24">
      <Reveal from="scale" className="relative overflow-hidden rounded-2xl bg-accent text-accent-fg px-6 py-12 md:px-14 md:py-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full border-[28px] border-accent-fg/10 animate-[float_7s_ease-in-out_infinite]" aria-hidden />
        <div className="absolute right-24 -bottom-16 w-40 h-40 rounded-full border-[20px] border-accent-fg/10 animate-[float_9s_ease-in-out_infinite_reverse]" aria-hidden />
        <div className="relative">
          <h2 className="font-sans text-3xl md:text-4xl font-semibold tracking-tight">Your next interview is coming.</h2>
          <p className="mt-3 text-base md:text-lg font-serif opacity-90">Start preparing for it properly — it takes two minutes.</p>
        </div>
        <Link
          href="/login?mode=signup"
          className="group relative inline-flex items-center justify-center gap-2 shrink-0 rounded-md bg-surface text-ink-950 font-sans font-medium px-6 py-3 shadow-pop hover:bg-paper hover:-translate-y-0.5 transition-all"
        >
          Create a free account
          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden />
        </Link>
      </Reveal>
    </section>
  );
}

function SectionHeading({
  eyebrow,
  title,
  body,
  align = "center",
}: {
  eyebrow: string;
  title: string;
  body?: string;
  align?: "center" | "left";
}) {
  return (
    <div className={align === "center" ? "text-center max-w-2xl mx-auto" : "max-w-xl"}>
      <p className="text-xs font-sans font-semibold text-accent uppercase tracking-widest mb-3">{eyebrow}</p>
      <h2 className="font-sans text-3xl md:text-4xl font-semibold text-ink-950 tracking-tight leading-tight">{title}</h2>
      {body && <p className="mt-4 text-base md:text-lg font-serif text-ink-600 leading-relaxed">{body}</p>}
    </div>
  );
}
