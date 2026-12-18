import { FileText, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";

/**
 * A still of Rewind's search page, built from the same styles as the app:
 * a query in the student's own words finds the notes page and the past-paper
 * question, without sharing a single keyword.
 */
export function SearchPreview() {
  return (
    <figure className="relative mx-auto w-full max-w-xl lg:mx-0">
      {/* Loose pages behind the window, peeking out at the corners. */}
      <div
        aria-hidden
        className="absolute inset-0 translate-x-3 translate-y-4 rotate-[2.5deg] rounded-2xl border bg-card shadow-sm sm:translate-x-5 sm:translate-y-5"
      />
      <div
        aria-hidden
        className="absolute inset-0 -translate-x-2 translate-y-3 rotate-[-2deg] rounded-2xl border bg-card shadow-sm sm:-translate-x-3"
      />
      <div
        aria-hidden
        className="relative rounded-2xl border bg-card p-3 shadow-[0_24px_60px_-24px] shadow-primary/25 sm:p-4"
      >
        <div className="flex items-center gap-2.5 rounded-xl border bg-background px-3.5 py-3">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate text-sm">
            splitting a table without losing data
          </span>
          <span className="h-4 w-px shrink-0 animate-pulse bg-primary motion-reduce:animate-none" />
        </div>

        <p className="mt-4 px-1 text-xs font-medium text-muted-foreground">
          Related by meaning
        </p>

        <ol className="mt-2 flex flex-col gap-2.5">
          <PreviewResult
            title="DBMS unit 2 notes"
            kind="Notes"
            meta="Database Systems · dbms-unit-2.pdf"
            page="Page 14"
            strength="Close in meaning"
            text="A lossless decomposition keeps every original tuple after a natural join of the parts, so no information is lost when a relation is split."
          />
          <PreviewResult
            title="End-sem paper, May 2025"
            kind="Past paper"
            meta="Database Systems · dbms-endsem-2025.pdf"
            page="Page 2"
            strength="Close in meaning"
            text="Q3. Explain lossless join decomposition with a suitable example. (10 marks)"
          />
        </ol>
      </div>

      <figcaption className="sr-only">
        Example: searching “splitting a table without losing data” finds page 14
        of the DBMS notes and question 3 of the May 2025 paper, both about
        lossless decomposition.
      </figcaption>
    </figure>
  );
}

function PreviewResult(props: {
  title: string;
  kind: string;
  meta: string;
  page: string;
  strength: string;
  text: string;
}) {
  return (
    <li className="rounded-xl border bg-card p-3.5">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        <span className="text-sm font-medium">{props.title}</span>
        <Badge variant="secondary">{props.kind}</Badge>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{props.meta}</p>
      <div className="mt-2.5 rounded-lg bg-muted/60 px-3 py-2">
        <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {props.page}
          <Badge variant="outline" className="bg-card">
            {props.strength}
          </Badge>
        </span>
        <p className="mt-1 text-[0.8rem] leading-relaxed">{props.text}</p>
      </div>
    </li>
  );
}
