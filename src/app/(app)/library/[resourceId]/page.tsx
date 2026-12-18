import { ArrowLeft, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { listSubjects } from "@/lib/data/academic";
import { getExamPaper, listTopicOptions } from "@/lib/data/papers";
import { getResource } from "@/lib/data/resources";
import { extractPaper } from "@/lib/papers/extract";
import { formatBytes } from "@/lib/resources/files";
import { withInterruptedFlag } from "@/lib/resources/status";
import { idSchema } from "@/lib/validation/academic";
import { RESOURCE_KIND_LABELS } from "@/lib/validation/resources";

import { StatusBadge } from "../status-badge";
import { RefreshAfterIndexing } from "../../refresh-after-indexing";
import { PageText } from "./page-text";
import { PaperQuestions } from "./paper-questions";

export const metadata: Metadata = { title: "Resource" };

async function ResourceDetail({ params }: PageProps<"/library/[resourceId]">) {
  const id = idSchema.safeParse((await params).resourceId);
  if (!id.success) notFound();

  const [found, subjects] = await Promise.all([
    getResource(id.data),
    listSubjects(),
  ]);
  if (!found) notFound();
  const { resource, pages } = found;

  const subject = subjects.find((s) => s.id === resource.subjectId) ?? null;
  const [{ interrupted }] = withInterruptedFlag([resource]);
  const status = interrupted ? "interrupted" : resource.status;
  const pageLabel = resource.mimeType === "application/pdf" ? "Page" : "Part";

  const isPaper =
    resource.kind === "pyq" && resource.status === "ready" && pages.length > 0;
  const [saved, topics] = isPaper
    ? await Promise.all([
        getExamPaper(resource.id, subject?.id ?? null),
        subject ? listTopicOptions(subject.id) : [],
      ])
    : [null, []];
  // Extraction is cheap and pure, so the draft is made on each visit until
  // the student saves a reviewed version.
  const draft =
    isPaper && !saved
      ? extractPaper(pages, {
          title: resource.title,
          fileName: resource.fileName,
        })
      : null;

  return (
    <article>
      <Link
        href="/library"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Library
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              {resource.title}
            </h1>
            <StatusBadge status={status} />
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {RESOURCE_KIND_LABELS[resource.kind]} ·{" "}
            {subject?.name ?? "No subject"} · {resource.fileName} ·{" "}
            {formatBytes(resource.sizeBytes)}
          </p>
        </div>
        {resource.status !== "uploading" && (
          <a
            href={`/library/${resource.id}/file`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline" })}
          >
            <ExternalLink aria-hidden />
            Open original
          </a>
        )}
      </header>

      {isPaper && (
        <PaperQuestions
          resourceId={resource.id}
          subject={subject && { id: subject.id, name: subject.name }}
          pageCount={pages.length}
          pageLabel={pageLabel}
          saved={saved}
          draft={draft}
          topics={topics}
        />
      )}

      {resource.status === "needs_ocr" && <RefreshAfterIndexing />}

      <section aria-labelledby="extracted-heading" className="mt-8">
        <h2 id="extracted-heading" className="font-medium">
          Extracted text
        </h2>
        {resource.status === "failed" ? (
          <p className="mt-2 text-sm text-destructive">
            {resource.statusMessage ?? "Text extraction failed."} You can retry
            it from the library.
          </p>
        ) : resource.status === "needs_ocr" ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {resource.statusMessage ??
              "This is an image or a scanned document, so its text is being read with text recognition (OCR) in the background. It becomes searchable once that finishes."}{" "}
            The original is saved and can be opened.
          </p>
        ) : pages.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Text hasn&apos;t been extracted yet.
          </p>
        ) : (
          <>
            {resource.readByOcr && (
              <p className="mt-1.5 text-sm text-muted-foreground">
                Read from a scan with text recognition (OCR), so some words may
                be wrong. Correct a page to fix them; search uses your
                correction.
              </p>
            )}
            <ol className="mt-4 flex flex-col gap-4">
              {pages.map((page) => (
                <PageText
                  key={page.pageNumber}
                  resourceId={resource.id}
                  page={page}
                  pageLabel={pageLabel}
                />
              ))}
            </ol>
          </>
        )}
      </section>
    </article>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading resource">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="mt-4 h-8 w-72" />
      <Skeleton className="mt-2 h-4 w-96" />
      <Skeleton className="mt-8 h-40 rounded-xl" />
    </div>
  );
}

export default function ResourcePage(
  props: PageProps<"/library/[resourceId]">,
) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <ResourceDetail {...props} />
    </Suspense>
  );
}
