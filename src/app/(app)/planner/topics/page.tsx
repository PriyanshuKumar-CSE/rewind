import { ArrowLeft, ListTree } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { listPlannerSubjects } from "@/lib/data/planner";
import { formatMinutes } from "@/lib/planner/dates";

import { TopicRow } from "./topic-row";

export const metadata: Metadata = { title: "Topics" };

async function TopicsData() {
  const subjects = await listPlannerSubjects();

  if (subjects.length === 0) {
    return (
      <section className="mt-8 flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center">
        <ListTree aria-hidden className="size-8 text-muted-foreground" />
        <h2 className="mt-4 font-medium">No syllabus topics yet</h2>
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          Add a syllabus to a subject and its topics show up here.
        </p>
        <Link href="/subjects" className={`${buttonVariants()} mt-6`}>
          Go to subjects
        </Link>
      </section>
    );
  }

  return (
    <div className="mt-8 flex flex-col gap-8">
      {subjects.map((subject) => {
        const done = subject.topics.filter((t) => t.status === "done").length;
        const left = subject.topics.reduce(
          (sum, t) => sum + t.remainingMinutes,
          0,
        );
        const share = subject.topics.length
          ? Math.round((done / subject.topics.length) * 100)
          : 0;
        return (
          <section key={subject.id} aria-labelledby={`subject-${subject.id}`}>
            <div className="flex flex-wrap items-end justify-between gap-2 px-1">
              <h2 id={`subject-${subject.id}`} className="font-medium">
                <Link
                  href={`/subjects/${subject.id}`}
                  className="hover:underline"
                >
                  {subject.name}
                </Link>
              </h2>
              <p className="text-xs text-muted-foreground tabular-nums">
                {done} of {subject.topics.length} done
                {left > 0 && ` · about ${formatMinutes(left)} left`}
              </p>
            </div>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-label={`${subject.name} progress`}
              aria-valuenow={share}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-success transition-[width]"
                style={{ width: `${share}%` }}
              />
            </div>
            <div className="mt-3 overflow-hidden rounded-xl border bg-card">
              <div
                aria-hidden
                className="hidden grid-cols-[minmax(0,1fr)_9rem_9rem_8rem] gap-3 border-b bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground sm:grid"
              >
                <span>Topic</span>
                <span>Progress</span>
                <span>How well you know it</span>
                <span>Your time</span>
              </div>
              <ul className="divide-y">
                {subject.topics.map((topic) => (
                  <TopicRow key={topic.id} topic={topic} />
                ))}
              </ul>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function TopicsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading topics" className="mt-8">
      <Skeleton className="h-5 w-48" />
      <Skeleton className="mt-3 h-64 rounded-xl" />
    </div>
  );
}

export default function TopicsPage() {
  return (
    <>
      <Link
        href="/planner"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Study plan
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Topics</h1>
      <p className="mt-1 max-w-prose text-sm text-muted-foreground">
        Mark your progress and how well you know each topic. Times are estimated
        from your material and past papers; type your own to override. The plan
        uses all of this.
      </p>
      <Suspense fallback={<TopicsSkeleton />}>
        <TopicsData />
      </Suspense>
    </>
  );
}
