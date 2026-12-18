import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CircleCheck,
  FileText,
  FolderOpen,
  ListTree,
  Search,
  Target,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { listSubjects } from "@/lib/data/academic";
import { getPlanner, type PlannerSubject } from "@/lib/data/planner";
import { listResources, type Resource } from "@/lib/data/resources";
import { daysBetween, formatMinutes, type IsoDate } from "@/lib/planner/dates";
import { getTimeZone, getToday } from "@/lib/today";
import { cn } from "@/lib/utils";
import { RESOURCE_KIND_LABELS } from "@/lib/validation/resources";

import { SessionRow } from "../planner/session-row";

export const metadata: Metadata = { title: "Today" };

/** Not-done topics shown under "Focus". */
const FOCUS_COUNT = 5;
const RECENT_COUNT = 5;

function longDate(date: IsoDate) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function greeting(timeZone: string) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone,
    }).format(new Date()),
  );
  if (hour < 5) return "Up late";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

async function TodayData() {
  const [today, timeZone] = await Promise.all([getToday(), getTimeZone()]);
  const [planner, allSubjects, files] = await Promise.all([
    getPlanner(today),
    listSubjects(),
    listResources(),
  ]);
  const { subjects, sessions } = planner;
  const activeSubjects = allSubjects.filter((s) => !s.archivedAt);

  const todays = sessions.filter((s) => s.date === today);
  const missed = sessions.filter(
    (s) => s.date < today && s.status === "planned",
  );
  const hasPlan = sessions.some((s) => s.date >= today);
  const doneToday = todays.filter((s) => s.status === "done");
  const exams = subjects
    .filter((s): s is PlannerSubject & { examDate: IsoDate } =>
      Boolean(s.examDate && s.examDate >= today),
    )
    .sort((a, b) => a.examDate.localeCompare(b.examDate));
  const focus = subjects
    .flatMap((s) =>
      s.topics
        .filter((t) => t.status !== "done" && (t.priority ?? 0) > 0)
        .map((t) => ({ ...t, subjectName: s.name })),
    )
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
    .slice(0, FOCUS_COUNT);

  const setup = [
    {
      done: activeSubjects.length > 0,
      title: "Add your subjects",
      text: "Everything is organised around them.",
      href: "/subjects",
      icon: BookOpen,
    },
    {
      done: files.length > 0,
      title: "Upload notes and past papers",
      text: "PDFs, photos and scans. Rewind reads them in your browser.",
      href: "/library",
      icon: FolderOpen,
    },
    {
      done: subjects.length > 0,
      title: "Add a syllabus",
      text: "See which topics your files cover, and which they don't.",
      href: activeSubjects[0]
        ? `/subjects/${activeSubjects[0].id}`
        : "/subjects",
      icon: ListTree,
    },
    {
      done: hasPlan,
      title: "Plan your study",
      text: "Exam dates and free time in; a day-by-day plan out.",
      href: "/planner",
      icon: CalendarDays,
    },
  ];
  const setupLeft = setup.filter((step) => !step.done).length;

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">{longDate(today)}</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">
            {greeting(timeZone)}
          </h1>
        </div>
        <form
          action="/search"
          role="search"
          className="relative w-full sm:w-72"
        >
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            name="q"
            type="search"
            aria-label="Search your notes"
            placeholder="Search your notes and papers"
            className="h-9 pr-8 pl-8"
          />
          <kbd
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border bg-muted px-1.5 font-mono text-[0.65rem] text-muted-foreground sm:block"
          >
            /
          </kbd>
        </form>
      </header>

      {setupLeft > 0 && (
        <section
          aria-labelledby="setup-heading"
          className="mt-8 rounded-xl border bg-card p-5"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="setup-heading" className="font-semibold">
              Get set up
            </h2>
            <span className="text-xs text-muted-foreground">
              {setup.length - setupLeft} of {setup.length} done
            </span>
          </div>
          <ol className="mt-4 grid gap-2 sm:grid-cols-2">
            {setup.map((step) => (
              <li key={step.title}>
                <Link
                  href={step.href}
                  className={cn(
                    "group flex h-full items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50",
                    step.done && "border-dashed",
                  )}
                >
                  {step.done ? (
                    <CircleCheck
                      aria-hidden
                      className="mt-0.5 size-5 shrink-0 text-success"
                    />
                  ) : (
                    <step.icon
                      aria-hidden
                      className="mt-0.5 size-5 shrink-0 text-primary"
                    />
                  )}
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block text-sm font-medium",
                        step.done && "text-muted-foreground line-through",
                      )}
                    >
                      {step.title}
                      {step.done && <span className="sr-only"> (done)</span>}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {step.text}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="sessions-heading">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <h2 id="sessions-heading" className="font-semibold">
                Today&apos;s study
              </h2>
              {todays.length > 0 && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {doneToday.length} of {todays.length} done ·{" "}
                  {formatMinutes(
                    doneToday.reduce((sum, s) => sum + s.minutes, 0),
                  )}{" "}
                  of{" "}
                  {formatMinutes(todays.reduce((sum, s) => sum + s.minutes, 0))}
                </span>
              )}
            </div>
            {todays.length > 0 ? (
              <>
                <ul className="mt-2 divide-y rounded-xl border bg-card">
                  {todays.map((session) => (
                    <SessionRow
                      key={session.id}
                      session={session}
                      today={today}
                    />
                  ))}
                </ul>
                {doneToday.length === todays.length && (
                  <p className="mt-2 px-1 text-sm text-success">
                    All done for today. Well earned.
                  </p>
                )}
              </>
            ) : (
              <div className="mt-2 rounded-xl border border-dashed px-4 py-8 text-center">
                <p className="text-sm text-muted-foreground">
                  {hasPlan
                    ? "Nothing planned today. Rest, or get ahead on tomorrow."
                    : "No study plan yet. Add exam dates and your free time, and Rewind plans each day for you."}
                </p>
                <Link
                  href="/planner"
                  className={cn(
                    buttonVariants({
                      variant: hasPlan ? "outline" : "default",
                    }),
                    "mt-4",
                  )}
                >
                  {hasPlan ? "See the week" : "Plan my study"}
                  <ArrowRight aria-hidden />
                </Link>
              </div>
            )}
            {missed.length > 0 && (
              <p className="mt-2 px-1 text-sm text-muted-foreground">
                {missed.length === 1
                  ? "1 missed session."
                  : `${missed.length} missed sessions.`}{" "}
                <Link href="/planner" className="font-medium underline">
                  Fit {missed.length === 1 ? "it" : "them"} back in
                </Link>
              </p>
            )}
          </section>

          {focus.length > 0 && (
            <section aria-labelledby="focus-heading">
              <div className="px-1">
                <h2 id="focus-heading" className="font-semibold">
                  Focus topics
                </h2>
                <p className="text-xs text-muted-foreground">
                  Asked most in your past papers, and not done yet.
                </p>
              </div>
              <ol className="mt-2 divide-y rounded-xl border bg-card">
                {focus.map((topic, index) => (
                  <li
                    key={topic.id}
                    className="flex items-center gap-3 px-4 py-2.5"
                  >
                    <span
                      aria-hidden
                      className="w-4 text-right text-xs text-muted-foreground tabular-nums"
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {topic.title}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        <Link
                          href={`/subjects/${topic.subjectId}`}
                          className="hover:text-foreground hover:underline"
                        >
                          {topic.subjectName}
                        </Link>{" "}
                        · {topic.unitTitle}
                      </p>
                    </div>
                    <PriorityMeter value={topic.priority ?? 0} />
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-8">
          <section aria-labelledby="exams-heading">
            <h2 id="exams-heading" className="px-1 font-semibold">
              Exams
            </h2>
            {exams.length > 0 ? (
              <ul className="mt-2 flex flex-col gap-2">
                {exams.map((subject) => (
                  <ExamCard key={subject.id} subject={subject} today={today} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                No upcoming exams.{" "}
                <Link href="/planner" className="font-medium underline">
                  Add exam dates
                </Link>{" "}
                to count down and plan.
              </p>
            )}
          </section>

          <section aria-labelledby="recent-heading">
            <div className="flex items-baseline justify-between px-1">
              <h2 id="recent-heading" className="font-semibold">
                Recent files
              </h2>
              {files.length > 0 && (
                <Link
                  href="/library"
                  className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                >
                  All files
                </Link>
              )}
            </div>
            {files.length > 0 ? (
              <ul className="mt-2 divide-y rounded-xl border bg-card">
                {files.slice(0, RECENT_COUNT).map((file) => (
                  <RecentFile
                    key={file.id}
                    file={file}
                    subject={
                      allSubjects.find((s) => s.id === file.subjectId)?.name
                    }
                  />
                ))}
              </ul>
            ) : (
              <p className="mt-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                Nothing uploaded yet.{" "}
                <Link href="/library" className="font-medium underline">
                  Upload notes
                </Link>
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

function PriorityMeter({ value }: { value: number }) {
  const level = value >= 0.66 ? 3 : value >= 0.33 ? 2 : 1;
  const label = ["", "Low", "Medium", "High"][level];
  return (
    <span
      className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground"
      title={`${label} priority`}
    >
      <Target aria-hidden className="size-3.5" />
      <span className="sr-only">{label} priority</span>
      <span aria-hidden className="flex gap-0.5">
        {[1, 2, 3].map((bar) => (
          <span
            key={bar}
            className={cn(
              "h-3 w-1 rounded-full",
              bar <= level ? "bg-primary" : "bg-muted",
            )}
          />
        ))}
      </span>
    </span>
  );
}

function ExamCard({
  subject,
  today,
}: {
  subject: PlannerSubject & { examDate: IsoDate };
  today: IsoDate;
}) {
  const days = daysBetween(today, subject.examDate);
  const done = subject.topics.filter((t) => t.status === "done").length;
  const total = subject.topics.length;
  const share = total ? Math.round((done / total) * 100) : 0;
  return (
    <li>
      <Link
        href={`/subjects/${subject.id}`}
        className="flex items-center gap-4 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/50"
      >
        <div
          className={cn(
            "flex w-12 shrink-0 flex-col items-center rounded-lg py-1.5",
            days <= 3 ? "bg-warning/15" : "bg-muted",
          )}
        >
          <span className="text-lg leading-none font-semibold tabular-nums">
            {days}
          </span>
          <span className="mt-0.5 text-[0.65rem] text-muted-foreground">
            {days === 1 ? "day" : "days"}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            {subject.name}
            {days === 0 && <span className="text-primary"> · today</span>}
          </p>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label={`${subject.name} topics done`}
            aria-valuenow={share}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-success"
              style={{ width: `${share}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {done} of {total} topics done
          </p>
        </div>
      </Link>
    </li>
  );
}

function RecentFile({
  file,
  subject,
}: {
  file: Resource;
  subject: string | undefined;
}) {
  return (
    <li>
      <Link
        href={`/library/${file.id}`}
        className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/50"
      >
        <FileText
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm">{file.title}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {[RESOURCE_KIND_LABELS[file.kind], subject]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
      </Link>
    </li>
  );
}

function TodaySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading today">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-2 h-8 w-56" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    </div>
  );
}

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayData />
    </Suspense>
  );
}
