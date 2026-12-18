const ROWS = [
  { topic: "Normalization", papers: 5, marks: 52 },
  { topic: "SQL and joins", papers: 6, marks: 34 },
  { topic: "Transactions", papers: 4, marks: 38 },
  { topic: "Indexing and hashing", papers: 2, marks: 14 },
] as const;

const PAPERS = 6;
const MAX_MARKS = Math.max(...ROWS.map((row) => row.marks));

/**
 * A preview of past-paper analytics (Milestone 4, not built yet): how often
 * each topic was asked, and for how many marks, across a subject's papers.
 */
export function PapersPreview() {
  return (
    <figure className="w-full">
      <div
        aria-hidden
        className="rounded-2xl border bg-card p-4 shadow-[0_24px_60px_-28px] shadow-primary/20 sm:p-5"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-medium">Database Systems</span>
          <span className="text-xs text-muted-foreground">
            {PAPERS} past papers, 2020–2025
          </span>
        </div>
        <ul className="mt-4 flex flex-col gap-3.5">
          {ROWS.map((row) => (
            <li key={row.topic}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span>{row.topic}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {row.papers} of {PAPERS} papers · {row.marks} marks
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${(row.marks / MAX_MARKS) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-4 border-t pt-3.5 text-xs text-muted-foreground">
          Every number links to the questions behind it.
        </p>
      </div>
      <figcaption className="sr-only">
        Preview of a planned feature: a subject&apos;s topics ranked by marks
        across six past papers, for example Normalization asked in 5 of 6 papers
        for 52 marks.
      </figcaption>
    </figure>
  );
}
