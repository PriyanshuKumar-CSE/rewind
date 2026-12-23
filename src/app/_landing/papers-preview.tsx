const ROWS = [
  { topic: "Normalization", papers: 5, marks: 52 },
  { topic: "SQL and joins", papers: 6, marks: 34 },
  { topic: "Transactions", papers: 4, marks: 38 },
  { topic: "Indexing and hashing", papers: 2, marks: 14 },
] as const;

const PAPERS = 6;
const MAX_MARKS = Math.max(...ROWS.map((row) => row.marks));

/**
 * A picture of past-paper analytics: how often
 * each topic was asked, and for how many marks, across a subject's papers.
 */
export function PapersPreview() {
  return (
    <figure className="w-full">
      <div
        aria-hidden
        className="rounded-xl border bg-card p-4 shadow-[0_2px_10px_rgba(28,29,23,0.05)] sm:p-5 dark:shadow-none"
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-medium">Database Systems</span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {PAPERS} papers · 2020–2025
          </span>
        </div>
        <ul className="mt-4 flex flex-col gap-4">
          {ROWS.map((row) => (
            <li key={row.topic}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span>{row.topic}</span>
                <span className="font-mono text-xs text-muted-foreground tabular-nums">
                  {row.papers}/{PAPERS} · {row.marks} marks
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-sm bg-muted">
                <div
                  className="h-full rounded-sm bg-primary"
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
