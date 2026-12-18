import { ArrowLeft, FolderOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { listPeriods } from "@/lib/data/academic";
import { getSubjectPapers } from "@/lib/data/papers";
import { listResources } from "@/lib/data/resources";
import {
  getSubject,
  getSyllabus,
  listSyllabusSources,
} from "@/lib/data/syllabus";
import { getToday } from "@/lib/today";
import { idSchema } from "@/lib/validation/academic";

import { ExamDateField } from "./exam-date-field";
import { ExamFocus } from "./exam-focus";
import { SyllabusView } from "./syllabus-view";

export const metadata: Metadata = { title: "Subject" };

async function SubjectDetail({ params }: PageProps<"/subjects/[subjectId]">) {
  const id = idSchema.safeParse((await params).subjectId);
  if (!id.success) notFound();

  const subject = await getSubject(id.data);
  if (!subject) notFound();

  const [units, sources, files, periods, papers, today] = await Promise.all([
    getSyllabus(subject.id),
    listSyllabusSources(),
    listResources({ subjectId: subject.id }),
    listPeriods(),
    getSubjectPapers(subject.id),
    getToday(),
  ]);
  const period = periods.find((p) => p.id === subject.periodId);
  // Offer this subject's own syllabus files first.
  const orderedSources = [
    ...sources.filter((s) => s.subjectId === subject.id),
    ...sources.filter((s) => s.subjectId !== subject.id),
  ];

  return (
    <article>
      <Link
        href="/subjects"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Subjects
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">
            {subject.name}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {[subject.code, period?.name ?? "No semester"]
              .filter(Boolean)
              .join(" · ")}
            {subject.archivedAt && " · Archived"}
          </p>
          {subject.description && (
            <p className="mt-3 max-w-2xl text-sm">{subject.description}</p>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <ExamDateField
            subjectId={subject.id}
            examDate={subject.examDate}
            today={today}
          />
          <Link
            href={`/library?subject=${subject.id}`}
            className={buttonVariants({ variant: "outline" })}
          >
            <FolderOpen aria-hidden />
            {files.length === 1 ? "1 file" : `${files.length} files`}
          </Link>
        </div>
      </header>

      {/* Papers first once there are any: the evidence is the payoff. */}
      {papers.papers.length > 0 && (
        <ExamFocus subjectName={subject.name} units={units} data={papers} />
      )}

      <SyllabusView
        subjectId={subject.id}
        units={units}
        sources={orderedSources}
        fileCount={files.length}
      />

      {papers.papers.length === 0 && (
        <ExamFocus subjectName={subject.name} units={units} data={papers} />
      )}
    </article>
  );
}

function SubjectSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading subject">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="mt-4 h-8 w-64" />
      <Skeleton className="mt-2 h-4 w-40" />
      <Skeleton className="mt-10 h-6 w-28" />
      <Skeleton className="mt-4 h-48 rounded-xl" />
    </div>
  );
}

export default function SubjectPage(props: PageProps<"/subjects/[subjectId]">) {
  return (
    <Suspense fallback={<SubjectSkeleton />}>
      <SubjectDetail {...props} />
    </Suspense>
  );
}
