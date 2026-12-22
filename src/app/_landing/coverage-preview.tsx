import { ChevronRight } from "lucide-react";

type Topic = {
  title: string;
  pages: number;
  open?: string[];
};

const TOPICS: Topic[] = [
  { title: "Functional dependencies", pages: 4 },
  {
    title: "Normal forms and BCNF",
    pages: 3,
    open: ["DBMS unit 2 notes · Page 9", "End-sem paper, May 2025 · Page 1"],
  },
  { title: "Lossless join decomposition", pages: 2 },
  { title: "Multivalued dependencies", pages: 0 },
];

/** A still of a unit on the subject page, in the app's own styles. */
export function CoveragePreview() {
  return (
    <figure className="w-full">
      <div
        aria-hidden
        className="rounded-xl border bg-card shadow-[0_2px_10px_rgba(28,29,23,0.05)] dark:shadow-none"
      >
        <div className="flex items-baseline justify-between gap-2 border-b px-4 py-3.5">
          <span className="font-medium">Unit 3: Normalization</span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            3/4 covered
          </span>
        </div>
        <ul className="py-1">
          {TOPICS.map((topic) => (
            <li key={topic.title}>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="flex items-center gap-1.5">
                  {topic.pages > 0 && (
                    <ChevronRight
                      className={
                        topic.open
                          ? "size-4 rotate-90 text-muted-foreground"
                          : "size-4 text-muted-foreground"
                      }
                    />
                  )}
                  {topic.title}
                </span>
                {topic.pages > 0 ? (
                  <span className="shrink-0 font-mono text-xs text-success tabular-nums">
                    {topic.pages} pages
                  </span>
                ) : (
                  <span className="shrink-0 font-mono text-xs text-warning">
                    No material yet
                  </span>
                )}
              </div>
              {topic.open && (
                <ul className="flex flex-col gap-1 px-4 pb-3 pl-10">
                  {topic.open.map((page) => (
                    <li key={page} className="text-xs text-muted-foreground">
                      {page}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="sr-only">
        Example: in Unit 3, three topics link to pages in the student&apos;s
        notes and past papers, and “Multivalued dependencies” is flagged as
        having no material yet.
      </figcaption>
    </figure>
  );
}
