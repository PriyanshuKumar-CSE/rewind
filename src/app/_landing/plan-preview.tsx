import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

const SESSIONS = [
  {
    title: "Normal forms",
    subject: "Database Systems",
    minutes: 45,
    done: true,
  },
  {
    title: "Deadlocks",
    subject: "Operating Systems",
    minutes: 60,
    done: false,
  },
  {
    title: "Revise Database Systems",
    subject: "Past papers and weak topics",
    minutes: 30,
    done: false,
    revision: true,
  },
] as const;

const EXAMS = [
  { name: "Database Systems", days: 3, done: 70 },
  { name: "Operating Systems", days: 9, done: 35 },
] as const;

/** A static picture of the study plan: today's sessions and exam countdowns. */
export function PlanPreview() {
  return (
    <figure className="w-full">
      <div
        aria-hidden
        className="rounded-2xl border bg-card p-4 shadow-[0_24px_60px_-28px] shadow-primary/20 sm:p-5"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-medium">Today</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            1 of 3 done · 45 min of 2 h 15 min
          </span>
        </div>
        <ul className="mt-3 divide-y rounded-xl border">
          {SESSIONS.map((session) => (
            <li
              key={session.title}
              className="flex items-center gap-3 px-3 py-2.5"
            >
              <span
                className={cn(
                  "grid size-5 shrink-0 place-items-center rounded-full border-2",
                  session.done
                    ? "border-success bg-success text-white"
                    : "border-muted-foreground/40",
                )}
              >
                {session.done && <Check className="size-3" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block truncate text-sm font-medium",
                    session.done && "text-muted-foreground line-through",
                  )}
                >
                  {session.title}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {session.subject}
                </span>
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {session.minutes} min
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {EXAMS.map((exam) => (
            <div
              key={exam.name}
              className="flex items-center gap-3 rounded-xl border p-2.5"
            >
              <span
                className={cn(
                  "flex w-10 shrink-0 flex-col items-center rounded-lg py-1",
                  exam.days <= 3 ? "bg-warning/15" : "bg-muted",
                )}
              >
                <span className="text-base leading-none font-semibold tabular-nums">
                  {exam.days}
                </span>
                <span className="text-[0.6rem] text-muted-foreground">
                  days
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium">
                  {exam.name}
                </span>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-success"
                    style={{ width: `${exam.done}%` }}
                  />
                </span>
              </span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="sr-only">
        Example study plan: today&apos;s three sessions, one done, and
        countdowns to two exams.
      </figcaption>
    </figure>
  );
}
