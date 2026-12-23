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
        className="rounded-xl border bg-card p-4 shadow-[0_2px_10px_rgba(28,29,23,0.05)] sm:p-5 dark:shadow-none"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-medium">Today</span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            1/3 done · 45m of 2h 15m
          </span>
        </div>
        <ul className="mt-3 divide-y divide-border">
          {SESSIONS.map((session) => (
            <li key={session.title} className="flex items-center gap-3 py-2.5">
              <span
                className={cn(
                  "grid size-4 shrink-0 place-items-center rounded-[4px] border",
                  session.done
                    ? "border-success bg-success text-background"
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
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {session.minutes}m
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid grid-cols-2 gap-3 pt-1">
          {EXAMS.map((exam) => (
            <div key={exam.name} className="flex items-center gap-3 py-1">
              <span
                className={cn(
                  "flex w-10 shrink-0 flex-col items-center rounded-md py-1",
                  exam.days <= 3 ? "bg-warning/15" : "bg-muted",
                )}
              >
                <span className="font-mono text-sm leading-none font-semibold tabular-nums">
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
                <span className="mt-1.5 block h-1 overflow-hidden rounded-sm bg-muted">
                  <span
                    className="block h-full rounded-sm bg-success"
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
