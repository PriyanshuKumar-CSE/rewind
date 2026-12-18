import {
  CalendarDays,
  CircleAlert,
  CircleCheck,
  ListChecks,
  ListTree,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getPlanner,
  type Planner,
  type StudySession,
} from "@/lib/data/planner";
import {
  dayLabel,
  daysBetween,
  formatMinutes,
  type IsoDate,
  weekdayIndex,
} from "@/lib/planner/dates";
import { getToday } from "@/lib/today";
import { cn } from "@/lib/utils";

import { type ExamRow, ExamDates } from "./exam-dates";
import { PlanButton } from "./plan-button";
import { SessionRow } from "./session-row";
import { StudyTime } from "./study-time";
import { UpcomingDays } from "./upcoming-days";

export const metadata: Metadata = { title: "Study plan" };

/** Days listed before "Show more". */
const DAYS_SHOWN = 7;

function examRows(planner: Planner): ExamRow[] {
  const outcomes = new Map(planner.fresh.outcomes.map((o) => [o.subjectId, o]));
  return [...planner.subjects]
    .sort(
      (a, b) =>
        (a.examDate ?? "9999").localeCompare(b.examDate ?? "9999") ||
        a.name.localeCompare(b.name),
    )
    .map((subject) => {
      const outcome = outcomes.get(subject.id);
      const short =
        outcome?.unplanned.reduce((sum, t) => sum + t.minutes, 0) ?? 0;
      return {
        id: subject.id,
        name: subject.name,
        examDate: subject.examDate,
        fit:
          outcome && outcome.neededMinutes > 0
            ? Math.max(0, 1 - short / outcome.neededMinutes)
            : null,
        shortMinutes: short,
        topicsLeft: subject.topics.filter((t) => t.status !== "done").length,
      };
    });
}

function groupByDay(sessions: StudySession[]) {
  const days = new Map<IsoDate, StudySession[]>();
  for (const session of sessions) {
    const list = days.get(session.date) ?? [];
    list.push(session);
    days.set(session.date, list);
  }
  return [...days];
}

async function PlannerData() {
  const today = await getToday();
  const planner = await getPlanner(today);
  const { subjects, sessions, settings, fresh } = planner;

  if (subjects.length === 0) return <NoSyllabus />;

  const missed = sessions.filter(
    (s) => s.date < today && s.status === "planned",
  );
  const upcoming = sessions.filter((s) => s.date >= today);
  const hasPlan = upcoming.length > 0;
  const days = groupByDay(upcoming);
  const todays = days.find(([date]) => date === today)?.[1] ?? [];
  const later = days.filter(([date]) => date !== today);
  const exams = examRows(planner);
  const dated = exams.filter((e) => e.examDate && e.examDate > today);
  const shortfalls = fresh.outcomes.filter((o) => o.unplanned.length > 0);
  const topicTitle = new Map(
    subjects.flatMap((s) => s.topics.map((t) => [t.id, t.title] as const)),
  );
  const subjectName = new Map(subjects.map((s) => [s.id, s.name]));
  const todayCapacity = settings.unavailableDates.includes(today)
    ? 0
    : settings.minutesByWeekday[weekdayIndex(today)];

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Study plan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            What to study each day, so every topic is covered before its exam.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPlan && (
            <a
              href="#plan-settings"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "lg:hidden",
              )}
            >
              <CalendarDays aria-hidden />
              Exams and time
            </a>
          )}
          <Link
            href="/planner/topics"
            className={buttonVariants({ variant: "outline" })}
          >
            <ListChecks aria-hidden />
            Topics
          </Link>
          {hasPlan && (
            <PlanButton
              hasPlan
              disabled={dated.length === 0}
              variant="outline"
            />
          )}
        </div>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex min-w-0 flex-col gap-6">
          {!hasPlan && (
            <GetStarted
              hasExamDates={dated.length > 0}
              savedTime={settings.saved}
            />
          )}

          {hasPlan && planner.outdated && (
            <Callout
              tone="info"
              title="Your plan is out of date"
              action={<PlanButton hasPlan disabled={dated.length === 0} />}
            >
              {missed.length > 0
                ? `You have ${missed.length === 1 ? "a missed session" : `${missed.length} missed sessions`}. Update to fit ${missed.length === 1 ? "it" : "them"} back in.`
                : "Your topics, exam dates or study time changed since it was made."}{" "}
              Sessions you moved stay where you put them.
            </Callout>
          )}

          {shortfalls.map((outcome) => {
            const minutes = outcome.unplanned.reduce(
              (sum, t) => sum + t.minutes,
              0,
            );
            const names = outcome.unplanned
              .map((t) => topicTitle.get(t.topicId))
              .filter(Boolean);
            return (
              <Callout
                key={outcome.subjectId}
                tone="warning"
                title={`Not everything fits before ${subjectName.get(outcome.subjectId)} (${dayLabel(outcome.examDate, today)})`}
              >
                {formatMinutes(minutes)} of study doesn&apos;t fit, so{" "}
                {names.length === 1 ? "this topic is" : "these topics are"} left
                out, the ones past papers ask least first:{" "}
                <span className="font-medium text-foreground">
                  {names.slice(0, 4).join(", ")}
                  {names.length > 4 && ` and ${names.length - 4} more`}
                </span>
                . Add study time, or mark topics you already know as{" "}
                <Link href="/planner/topics" className="underline">
                  confident
                </Link>
                .
              </Callout>
            );
          })}

          {missed.length > 0 && (
            <section aria-labelledby="missed-heading">
              <DayHeading id="missed-heading" title="Missed" />
              <ul className="mt-2 divide-y rounded-xl border bg-card">
                {missed.map((session) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    today={today}
                    missed
                  />
                ))}
              </ul>
            </section>
          )}

          {hasPlan && (
            <section aria-labelledby="today-heading">
              <DayHeading
                id="today-heading"
                title="Today"
                detail={shortDate(today)}
                minutes={todays.reduce((sum, s) => sum + s.minutes, 0)}
                capacity={todayCapacity}
              />
              {todays.length > 0 ? (
                <ul className="mt-2 divide-y rounded-xl border bg-card">
                  {todays.map((session) => (
                    <SessionRow
                      key={session.id}
                      session={session}
                      today={today}
                    />
                  ))}
                </ul>
              ) : (
                <p className="mt-2 rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                  {todayCapacity === 0
                    ? "Day off. Nothing planned today."
                    : "Nothing planned today."}
                </p>
              )}
            </section>
          )}

          {later.length > 0 && (
            <UpcomingDays hidden={Math.max(0, later.length - DAYS_SHOWN)}>
              {later.map(([date, list], index) => (
                <section
                  key={date}
                  aria-labelledby={`day-${date}`}
                  data-extra={index >= DAYS_SHOWN || undefined}
                >
                  <DayHeading
                    id={`day-${date}`}
                    title={dayLabel(date, today)}
                    detail={
                      daysBetween(today, date) <= 1
                        ? shortDate(date)
                        : undefined
                    }
                    minutes={list.reduce((sum, s) => sum + s.minutes, 0)}
                  />
                  <ul className="mt-2 divide-y rounded-xl border bg-card">
                    {list.map((session) => (
                      <SessionRow
                        key={session.id}
                        session={session}
                        today={today}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </UpcomingDays>
          )}
        </div>

        <aside
          id="plan-settings"
          className="flex scroll-mt-20 flex-col gap-6"
        >
          <Panel
            title="Exams"
            description={
              dated.length === 0 ? "Add at least one date to plan." : undefined
            }
          >
            <ExamDates rows={exams} today={today} />
          </Panel>
          <Panel title="Study time">
            <StudyTime settings={settings} today={today} />
          </Panel>
        </aside>
      </div>
    </>
  );
}

function shortDate(date: IsoDate) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(",", "");
}

function DayHeading({
  id,
  title,
  detail,
  minutes,
  capacity,
}: {
  id: string;
  title: string;
  detail?: string;
  minutes?: number;
  capacity?: number;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-1">
      <h2 id={id} className="text-sm font-semibold">
        {title}
        {detail && (
          <span className="ml-2 font-normal text-muted-foreground">
            {detail}
          </span>
        )}
      </h2>
      {minutes !== undefined && minutes > 0 && (
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatMinutes(minutes)}
          {capacity ? ` of ${formatMinutes(capacity)}` : ""}
        </span>
      )}
    </div>
  );
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-4">
      <h2 className="font-medium">{title}</h2>
      {description && (
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      )}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Callout({
  tone,
  title,
  action,
  children,
}: {
  tone: "info" | "warning";
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      role={tone === "warning" ? "alert" : "status"}
      className={cn(
        "flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-start",
        tone === "warning"
          ? "border-warning/40 bg-warning/10"
          : "border-primary/25 bg-primary/5",
      )}
    >
      <CircleAlert
        aria-hidden
        className={cn(
          "hidden size-5 shrink-0 sm:block",
          tone === "warning" ? "text-warning" : "text-primary",
        )}
      />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{children}</p>
      </div>
      {action}
    </div>
  );
}

function GetStarted({
  hasExamDates,
  savedTime,
}: {
  hasExamDates: boolean;
  savedTime: boolean;
}) {
  const steps = [
    {
      done: hasExamDates,
      title: "Add your exam dates",
      text: "Each subject's exam sets the deadline for its topics.",
    },
    {
      done: savedTime,
      title: "Set your study time",
      text: "How many hours you have each day, and any days off.",
    },
  ];
  return (
    <section
      aria-labelledby="start-heading"
      className="rounded-xl border bg-card p-5 sm:p-6"
    >
      <CalendarDays aria-hidden className="size-7 text-primary" />
      <h2 id="start-heading" className="mt-3 text-lg font-semibold">
        Plan your study before the exams
      </h2>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Rewind estimates how long each topic takes from your material, how well
        you know it and how often past papers ask it, then spreads the work over
        the days you have, with revision just before each exam.
      </p>
      <ol className="mt-5 flex flex-col gap-3">
        {steps.map((step, i) => (
          <li key={step.title} className="flex gap-3">
            {step.done ? (
              <CircleCheck
                aria-hidden
                className="mt-0.5 size-5 shrink-0 text-success"
              />
            ) : (
              <span
                aria-hidden
                className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border text-xs text-muted-foreground"
              >
                {i + 1}
              </span>
            )}
            <div>
              <p className="text-sm font-medium">
                {step.title}
                <span className="sr-only">{step.done ? " (done)" : ""}</span>
              </p>
              <p className="text-sm text-muted-foreground">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <PlanButton hasPlan={false} disabled={!hasExamDates} />
        {!hasExamDates && (
          <span className="text-sm text-muted-foreground">
            Add an exam date first.
          </span>
        )}
      </div>
    </section>
  );
}

function NoSyllabus() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Study plan</h1>
      <section className="mt-8 flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center">
        <ListTree aria-hidden className="size-8 text-muted-foreground" />
        <h2 className="mt-4 font-medium">Add a syllabus to plan from</h2>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          The plan is built from your subjects&apos; syllabus topics. Open a
          subject and add its syllabus, then come back here.
        </p>
        <Link href="/subjects" className={cn(buttonVariants(), "mt-6")}>
          Go to subjects
        </Link>
      </section>
    </>
  );
}

function PlannerSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your plan">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="mt-2 h-4 w-80 max-w-full" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}

export default function PlannerPage() {
  return (
    <Suspense fallback={<PlannerSkeleton />}>
      <PlannerData />
    </Suspense>
  );
}
