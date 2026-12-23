import { Search } from "lucide-react";

/**
 * A still of Rewind's search page, built from the same styles as the app:
 * a query in the student's own words finds the notes page and the past-paper
 * question, without sharing a single keyword.
 */
export function SearchPreview() {
  return (
    <figure className="mx-auto w-full max-w-xl lg:mx-0">
      <div
        aria-hidden
        className="rounded-xl border bg-card p-4 shadow-[0_2px_10px_rgba(28,29,23,0.05)] sm:p-5 dark:shadow-none"
      >
        <div className="flex items-center gap-2.5 border-b pb-3.5">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate text-sm text-foreground">
            splitting a table without losing data
          </span>
        </div>

        <p className="mt-4 font-mono text-[0.7rem] tracking-[0.08em] text-muted-foreground uppercase">
          Related by meaning · 2 matches
        </p>

        <ol className="mt-2 divide-y divide-border">
          <PreviewResult
            title="DBMS unit 2 notes"
            kind="Notes"
            file="dbms-unit-2.pdf"
            page="Page 14"
            text="A lossless decomposition keeps every original tuple after a natural join of the parts, so no information is lost when a relation is split."
          />
          <PreviewResult
            title="End-sem paper, May 2025"
            kind="Past paper"
            file="dbms-endsem-2025.pdf"
            page="Page 2"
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
  file: string;
  page: string;
  text: string;
}) {
  return (
    <li className="py-4 first:pt-3 last:pb-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium">{props.title}</span>
        <span className="shrink-0 font-mono text-[0.68rem] text-muted-foreground uppercase">
          {props.kind} · {props.page}
        </span>
      </div>
      <p className="mt-0.5 font-mono text-xs text-muted-foreground">
        {props.file}
      </p>
      <blockquote className="mt-2.5 border-l-2 border-primary/40 pl-3 text-[0.82rem] leading-relaxed text-foreground/90">
        {props.text}
      </blockquote>
    </li>
  );
}
