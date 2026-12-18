import Link from "next/link";
import {
  BookOpenText,
  CalendarClock,
  FileSearch,
  type LucideIcon,
  ScrollText,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

type Capability = {
  icon: LucideIcon;
  title: string;
  description: string;
};

const capabilities: Capability[] = [
  {
    icon: FileSearch,
    title: "Find it by what you remember",
    description:
      "Search your notes and PDFs by meaning, not just filenames. Every result shows the passage and page it came from.",
  },
  {
    icon: BookOpenText,
    title: "Organise around your syllabus",
    description:
      "Break each subject into units and topics, then see every resource and question connected to a topic.",
  },
  {
    icon: ScrollText,
    title: "Read your past papers as evidence",
    description:
      "See how often a topic appeared, when and for how many marks, with a link to every original question. History, not predictions.",
  },
  {
    icon: CalendarClock,
    title: "Plan the time you actually have",
    description:
      "Turn your exam date and available hours into a realistic schedule you can adjust as you go.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-16 sm:py-24">
      <header className="max-w-2xl">
        <p className="text-sm font-medium text-primary">Rewind</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          Your semester&apos;s notes, papers and plans in one connected
          workspace.
        </h1>
        <p className="mt-4 text-base text-pretty text-muted-foreground sm:text-lg">
          Rewind turns scattered academic resources and previous-year question
          papers into searchable knowledge, evidence-backed exam insights and
          realistic study plans. The core features work without any paid AI
          service.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/signup" className={buttonVariants({ size: "lg" })}>
            Create an account
          </Link>
          <Link
            href="/login"
            className={buttonVariants({ size: "lg", variant: "outline" })}
          >
            Sign in
          </Link>
        </div>
      </header>

      <section aria-labelledby="capabilities-heading" className="mt-14">
        <h2 id="capabilities-heading" className="sr-only">
          What Rewind does
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {capabilities.map(({ icon: Icon, title, description }) => (
            <li key={title} className="rounded-xl border bg-card p-5">
              <Icon aria-hidden className="size-5 text-primary" />
              <h3 className="mt-3 font-medium">{title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {description}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-14 text-sm text-muted-foreground">
        Rewind is in early development. Uploads and search are coming next.
      </p>
    </main>
  );
}
