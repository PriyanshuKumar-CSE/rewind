import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import {
  listPeriods,
  listSubjectStats,
  listSubjects,
} from "@/lib/data/academic";
import { getToday } from "@/lib/today";

import { SubjectsBoard } from "./subjects-board";

export const metadata: Metadata = { title: "Subjects" };

async function SubjectsData() {
  const [periods, subjects, stats, today] = await Promise.all([
    listPeriods(),
    listSubjects(),
    listSubjectStats(),
    getToday(),
  ]);
  return (
    <SubjectsBoard
      periods={periods}
      subjects={subjects}
      stats={Object.fromEntries(stats)}
      today={today}
    />
  );
}

function SubjectsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading subjects">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="mt-2 h-4 w-72" />
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export default function SubjectsPage() {
  return (
    <Suspense fallback={<SubjectsSkeleton />}>
      <SubjectsData />
    </Suspense>
  );
}
