import { Instrument_Serif } from "next/font/google";
import Link from "next/link";

import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

const serif = Instrument_Serif({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-instrument",
});

const NOTES = [
  "Private by default, enforced at the database level.",
  "Search and OCR run locally in your browser.",
  "Free to use, with zero paid AI APIs.",
];

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div
      className={cn(
        serif.variable,
        "grid min-h-svh w-full flex-1 grid-cols-1 lg:grid-cols-[3fr_2fr]",
      )}
    >
      {/* Left 60%: editorial column */}
      <div className="hidden flex-col justify-between p-8 lg:flex lg:py-12 lg:pr-12 lg:pl-20 xl:pl-28">
        <Link href="/" className="w-fit rounded-md text-[1.05rem]">
          <Logo />
        </Link>
        <div className="my-auto max-w-lg py-12">
          <p className="font-mono text-xs tracking-[0.14em] text-primary/90 uppercase">
            Study, not search
          </p>
          <h2 className="mt-4 font-serif text-5xl leading-[1.04] tracking-tight text-balance xl:text-[3.6rem]">
            Everything you&apos;ve read,{" "}
            <em className="text-primary">finally</em> in one place.
          </h2>
          <ul className="mt-8 flex flex-col gap-3 border-l border-border pl-5">
            {NOTES.map((note) => (
              <li
                key={note}
                className="text-sm leading-relaxed text-muted-foreground"
              >
                {note}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">
          Made for students, at zero cost.
        </p>
      </div>

      {/* Right 40%: solid opaque panel with form */}
      <div className="flex flex-col bg-[#EAE6DC] p-6 sm:p-8 lg:p-12 dark:bg-[#1A1B14]">
        <div className="flex items-center justify-between gap-4 lg:justify-end">
          <Link href="/" className="rounded-md text-[1.05rem] lg:hidden">
            <Logo />
          </Link>
          <ThemeToggle />
        </div>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
