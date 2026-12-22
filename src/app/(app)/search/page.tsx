import type { Metadata } from "next";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { listSubjects, type Subject } from "@/lib/data/academic";
import { type SearchHit, searchLibrary } from "@/lib/data/search";
import { pageKey } from "@/lib/search/meaning";
import type { SnippetPart } from "@/lib/search/results";
import { parseSearchParams, type SearchInput } from "@/lib/validation/search";

import { MeaningResults } from "./meaning-results";
import { ResultCard } from "./result-card";
import { SearchForm } from "./search-form";

export const metadata: Metadata = { title: "Search" };

async function SearchData({ searchParams }: PageProps<"/search">) {
  const input = parseSearchParams(await searchParams);
  const [subjects, hits] = await Promise.all([
    listSubjects(),
    searchLibrary(input),
  ]);

  // Re-mount on each search so inputs and results start from the URL.
  const searchKey = `${input.query}|${input.subjectId}|${input.kind}`;

  return (
    <>
      <SearchForm key={`form:${searchKey}`} input={input} subjects={subjects} />
      <Results input={input} hits={hits} subjects={subjects} />
      {input.query && (
        <MeaningResults
          key={`meaning:${searchKey}`}
          input={input}
          hasKeywordHits={hits.length > 0}
          shownPages={hits.flatMap((hit) =>
            hit.pages.map((page) => pageKey(hit.resourceId, page.pageNumber)),
          )}
          subjectNames={Object.fromEntries(
            subjects.map((subject) => [subject.id, subject.name]),
          )}
        />
      )}
    </>
  );
}

function Results({
  input,
  hits,
  subjects,
}: {
  input: SearchInput;
  hits: SearchHit[];
  subjects: Subject[];
}) {
  if (!input.query) {
    return (
      <p className="mt-auto pt-12 text-xs leading-relaxed text-muted-foreground italic">
        Search the text of everything you&apos;ve uploaded, or describe what you
        remember, like &ldquo;splitting a table without losing data&rdquo;.
        Words are matched loosely, so &ldquo;normalise&rdquo; also finds
        &ldquo;normalisation&rdquo;. Put a phrase in quotes to match it exactly,
        or add -word to leave a word out.
      </p>
    );
  }

  if (hits.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-dashed p-6">
        <p className="font-medium">
          No pages contain the words &ldquo;{input.query}&rdquo;
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Pages with a similar meaning are shown below. You can also try other
          words{input.subjectId || input.kind ? " or clear the filters" : ""}.
          Scans are searchable once their text has been read (OCR) in the
          background.
        </p>
      </div>
    );
  }

  const subjectNames = new Map(subjects.map((s) => [s.id, s.name]));

  return (
    <section aria-labelledby="results-heading" className="mt-8">
      <h2
        id="results-heading"
        className="text-sm text-muted-foreground"
        aria-live="polite"
      >
        {hits.length === 1 ? "1 file matches" : `${hits.length} files match`}
      </h2>
      <ol className="mt-3 flex flex-col gap-3">
        {hits.map((hit) => (
          <ResultCard
            key={hit.resourceId}
            resourceId={hit.resourceId}
            title={hit.title}
            kind={hit.kind}
            mimeType={hit.mimeType}
            fileName={hit.fileName}
            subjectName={
              (hit.subjectId && subjectNames.get(hit.subjectId)) || null
            }
            detail={
              hit.pageCount === 0
                ? undefined
                : hit.pageCount === 1
                  ? "1 matching page"
                  : `${hit.pageCount} matching pages`
            }
            badges={
              hit.titleMatch && <Badge variant="outline">Title match</Badge>
            }
            pages={hit.pages.map((page) => ({
              pageNumber: page.pageNumber,
              text: <Snippet parts={page.snippet} />,
            }))}
          />
        ))}
      </ol>
    </section>
  );
}

function Snippet({ parts }: { parts: SnippetPart[] }) {
  return parts.map((part, index) =>
    part.match ? (
      <mark
        key={index}
        className="rounded-sm bg-primary/15 px-0.5 font-medium text-foreground"
      >
        {part.text}
      </mark>
    ) : (
      <span key={index}>{part.text}</span>
    ),
  );
}

function SearchSkeleton() {
  return (
    <div aria-busy="true" aria-label="Searching">
      <Skeleton className="h-10 w-full" />
      <div className="mt-3 flex gap-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="mt-8 flex flex-col gap-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <div className="flex min-h-[calc(100svh-9rem)] flex-col">
      <h1 className="text-2xl font-semibold tracking-tight">Search</h1>
      <p className="mt-1.5 mb-12 text-sm text-muted-foreground">
        Find the page you remember across all your notes and past papers.
      </p>
      <Suspense fallback={<SearchSkeleton />}>
        <SearchData {...props} />
      </Suspense>
    </div>
  );
}
