import {
  Check,
  Coins,
  type LucideIcon,
  MonitorSmartphone,
  ShieldCheck,
} from "lucide-react";
import type { Metadata } from "next";
import { Instrument_Serif } from "next/font/google";
import Link from "next/link";

import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

import { HeaderActions, HeroActions } from "./_landing/auth-actions";
import { CoveragePreview } from "./_landing/coverage-preview";
import { PapersPreview } from "./_landing/papers-preview";
import { PlanPreview } from "./_landing/plan-preview";
import { SearchPreview } from "./_landing/search-preview";

const serif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument",
});

export const metadata: Metadata = {
  title: { absolute: "Rewind · Find the page you remember" },
  description:
    "Search your notes and past papers by what you remember, see which syllabus topics they cover and which ones exams ask, and get a day-by-day study plan. Free, private, and it runs in your browser.",
};

const STEPS = [
  {
    title: "Upload what you already have",
    body: "Notes, slides, syllabi and past papers, as PDFs, text or photos. Text is pulled out page by page, scans included, right in your browser.",
  },
  {
    title: "Search by what you remember",
    body: "Type a word, or describe the idea in your own words. Results open on the exact page and show why they matched.",
  },
  {
    title: "See what your syllabus covers",
    body: "Paste your syllabus and every topic links to the pages that cover it. Topics with nothing yet stand out.",
  },
  {
    title: "Plan the days before the exam",
    body: "Add exam dates and your free time. Rewind spreads the topics over the days you have, with revision at the end.",
  },
];

const PRINCIPLES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: ShieldCheck,
    title: "Private by default",
    body: "Files are stored privately, and the database itself checks that only you can open your notes, files and search results.",
  },
  {
    icon: MonitorSmartphone,
    title: "Runs on your device",
    body: "Text extraction and the search model run in your browser, so your notes are never sent to an AI service.",
  },
  {
    icon: Coins,
    title: "Free to use",
    body: "No paid AI behind the core features. Your library, search, coverage and study plan cost nothing to run.",
  },
];

/** Section headings share one serif style. */
const H2 = "font-serif text-4xl leading-[1.05] tracking-tight sm:text-5xl";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm font-medium tracking-wide text-primary">{children}</p>
  );
}

export default function Home() {
  return (
    <div className={cn(serif.variable, "flex flex-1 flex-col")}>
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="rounded-md text-[1.05rem]">
          <Logo />
        </Link>
        <HeaderActions />
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative isolate overflow-hidden">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [background-size:100%_2.25rem] [mask-image:radial-gradient(ellipse_80%_70%_at_30%_10%,black,transparent_75%)] opacity-70"
          />
          <div className="mx-auto grid w-full max-w-6xl items-center gap-14 px-5 pt-12 pb-20 sm:px-8 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-20 lg:pb-28">
            <div className="animate-in duration-700 fill-mode-both fade-in slide-in-from-bottom-3">
              <Eyebrow>Academic memory for students</Eyebrow>
              <h1 className="mt-4 font-serif text-[2.9rem] leading-[1.02] tracking-tight text-balance sm:text-6xl lg:text-[4.4rem]">
                Find the page you <em className="text-primary">remember</em>,
                not the file you lost.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
                Rewind reads your notes and past papers, lets you search them in
                your own words, and maps everything to your syllabus, so you can
                see what&apos;s covered and what isn&apos;t.
              </p>
              <HeroActions className="mt-9" />
              <p className="mt-5 text-sm text-muted-foreground">
                Free to use · Your files stay private
              </p>
            </div>
            <div className="animate-in delay-150 duration-700 fill-mode-both fade-in slide-in-from-bottom-4">
              <SearchPreview />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          aria-labelledby="steps-heading"
          className="border-y bg-card/60"
        >
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
            <Eyebrow>How it works</Eyebrow>
            <h2 id="steps-heading" className={cn(H2, "mt-3 max-w-2xl")}>
              From scattered files to a plan in four steps
            </h2>
            <ol className="mt-12 grid gap-10 sm:grid-cols-2 md:gap-8 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li key={step.title} className="border-t pt-6">
                  <span
                    aria-hidden
                    className="font-serif text-4xl text-primary tabular-nums"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold tracking-tight">
                    {step.title}
                  </h3>
                  <p className="mt-2 leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Syllabus coverage */}
        <section aria-labelledby="coverage-heading">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-28">
            <div>
              <Eyebrow>Syllabus coverage</Eyebrow>
              <h2 id="coverage-heading" className={cn(H2, "mt-3")}>
                Know what you haven&apos;t covered, before the exam does.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
                Your syllabus becomes a checklist that fills itself in. Every
                topic connects to the pages in your notes and papers that
                explain it.
              </p>
              <ul className="mt-8 flex flex-col gap-4">
                {[
                  "Paste the syllabus. Units and topics are drafted for you to check.",
                  "Each topic links straight to the pages that cover it.",
                  "Topics with no material are flagged, so revision starts with the gaps.",
                ].map((point) => (
                  <li key={point} className="flex gap-3">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Check aria-hidden className="size-3.5" />
                    </span>
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <CoveragePreview />
          </div>
        </section>

        {/* Past papers */}
        <section aria-labelledby="papers-heading" className="bg-muted/40">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-28">
            <div className="lg:order-2">
              <Eyebrow>Past papers</Eyebrow>
              <h2 id="papers-heading" className={cn(H2, "mt-3")}>
                Past papers, read as evidence.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
                Rewind pulls each question out of your previous-year papers and
                links it to your syllabus. You see which topics come up, how
                often and for how many marks, with every number traced back to
                the original question. History, not predictions.
              </p>
            </div>
            <div className="lg:order-1">
              <PapersPreview />
            </div>
          </div>
        </section>

        {/* Study plan */}
        <section aria-labelledby="plan-heading">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:gap-16 lg:py-28">
            <div>
              <Eyebrow>Study plan</Eyebrow>
              <h2 id="plan-heading" className={cn(H2, "mt-3")}>
                A plan that fits the days you actually have.
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
                Tell Rewind when your exams are and how much time you have. It
                works out what to study each day, and shows you plainly when
                something won&apos;t fit.
              </p>
              <ul className="mt-8 flex flex-col gap-4">
                {[
                  "Each topic's time is estimated from your material, how well you know it and how often it's asked.",
                  "Revision is kept for the days just before each exam.",
                  "Miss a day or move a session, and the plan fits the rest around it.",
                ].map((point) => (
                  <li key={point} className="flex gap-3">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Check aria-hidden className="size-3.5" />
                    </span>
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
            <PlanPreview />
          </div>
        </section>

        {/* Principles */}
        <section aria-labelledby="principles-heading" className="border-t">
          <div className="mx-auto w-full max-w-6xl px-5 py-20 sm:px-8 lg:py-24">
            <h2
              id="principles-heading"
              className={cn(H2, "max-w-2xl text-balance")}
            >
              Built to be trusted with a semester of work
            </h2>
            <ul className="mt-12 grid gap-8 md:grid-cols-3">
              {PRINCIPLES.map(({ icon: Icon, title, body }) => (
                <li key={title}>
                  <span className="flex size-10 items-center justify-center rounded-xl border bg-card text-primary shadow-xs">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <h3 className="mt-4 font-semibold tracking-tight">{title}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted-foreground">
                    {body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Closing call to action */}
        <section aria-labelledby="cta-heading" className="px-5 pb-20 sm:px-8">
          <div className="relative isolate mx-auto w-full max-w-6xl overflow-hidden rounded-3xl bg-primary px-6 py-16 text-primary-foreground sm:px-12 sm:py-20">
            <div
              aria-hidden
              className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,currentColor_1px,transparent_1px)] [background-size:100%_2.25rem] opacity-[0.07]"
            />
            <h2
              id="cta-heading"
              className="max-w-2xl font-serif text-4xl leading-[1.05] tracking-tight text-balance sm:text-5xl"
            >
              Your next exam starts with what you already have.
            </h2>
            <p className="mt-4 max-w-xl text-lg text-primary-foreground/80">
              Upload a few PDFs and search them in under a minute.
            </p>
            <HeroActions className="mt-8" tone="inverse" />
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-3">
            <Logo className="text-foreground" />
            <span>Made for students, at zero cost.</span>
          </div>
          <nav aria-label="Account" className="flex gap-5">
            <Link href="/login" className="hover:text-foreground">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-foreground">
              Create an account
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
