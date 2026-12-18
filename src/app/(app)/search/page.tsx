import { FileText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { listSubjects, type Subject } from "@/lib/data/academic";
import { type SearchHit, searchLibrary } from "@/lib/data/search";
import type { SnippetPart } from "@/lib/search/results";
import { RESOURCE_KIND_LABELS } from "@/lib/validation/resources";
import { parseSearchParams, type SearchInput } from "@/lib/validation/search";

import { SearchForm } from "./search-form";

export const metadata: Metadata = { title: "Search" };

async function SearchData({ searchParams }: PageProps<"/search">) {
  const input = parseSearchParams(await searchParams);
  const [subjects, hits] = await Promise.all([
    listSubjects(),
    searchLibrary(input),
  ]);

  return (
    <>
      {/* Re-mount on each search so the inputs show the URL's values. */}
      <SearchForm
        key={`${input.query}|${input.subjectId}|${input.kind}`}
        input={input}
        subjects={subjects}
      />
      <Results input={input} hits={hits} subjects={subjects} />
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
      <p className="mt-10 text-sm text-muted-foreground">
        Search the text of everything you&apos;ve uploaded. Words are matched
        loosely, so &ldquo;normalise&rdquo; also finds
        &ldquo;normalisation&rdquo;. Put a phrase in quotes to match it exactly,
        or add -word to leave a word out.
      </p>
    );
  }

  if (hits.length === 0) {
    return (
      <div className="mt-10 rounded-xl border border-dashed p-8 text-center">
        <p className="font-medium">
          No matches for &ldquo;{input.query}&rdquo;
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Try fewer or different words
          {input.subjectId || input.kind ? ", or clear the filters" : ""}.
          Scanned files marked &ldquo;Needs OCR&rdquo; can&apos;t be searched
          yet.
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
          <li key={hit.resourceId} className="rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <FileText
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
              <Link
                href={`/library/${hit.resourceId}`}
                className="font-medium hover:underline"
              >
                {hit.title}
              </Link>
              <Badge variant="secondary">
                {RESOURCE_KIND_LABELS[hit.kind]}
              </Badge>
              {hit.titleMatch && <Badge variant="outline">Title match</Badge>}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {(hit.subjectId && subjectNames.get(hit.subjectId)) ??
                "No subject"}{" "}
              · {hit.fileName}
              {hit.pageCount > 0 &&
                ` · ${hit.pageCount === 1 ? "1 matching page" : `${hit.pageCount} matching pages`}`}
            </p>
            {hit.pages.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2">
                {hit.pages.map((page) => (
                  <li key={page.pageNumber}>
                    <Link
                      href={`/library/${hit.resourceId}#page-${page.pageNumber}`}
                      className="group block rounded-lg px-3 py-2 hover:bg-muted"
                    >
                      <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground">
                        {hit.mimeType === "application/pdf" ? "Page" : "Part"}{" "}
                        {page.pageNumber}
                      </span>
                      <Snippet parts={page.snippet} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Snippet({ parts }: { parts: SnippetPart[] }) {
  return (
    <p className="mt-0.5 text-sm leading-relaxed">
      {parts.map((part, index) =>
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
      )}
    </p>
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
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Search</h1>
      <p className="mt-1.5 mb-6 text-sm text-muted-foreground">
        Find the page you remember across all your notes and past papers.
      </p>
      <Suspense fallback={<SearchSkeleton />}>
        <SearchData {...props} />
      </Suspense>
    </div>
  );
}
