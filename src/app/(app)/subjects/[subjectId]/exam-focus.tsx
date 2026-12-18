import { ChevronRight, FileClock, Repeat2 } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import type { SubjectPapers } from "@/lib/data/papers";
import type { SyllabusUnitView } from "@/lib/data/syllabus";
import {
  type AskedQuestion,
  MIN_PAPERS_FOR_PRIORITY,
  PRIORITY_WEIGHTS,
  type TopicEvidence,
} from "@/lib/papers/analytics";
import { paperDate } from "@/lib/papers/format";

type Props = {
  subjectName: string;
  units: SyllabusUnitView[];
  data: SubjectPapers;
};

/** Topics listed before the rest are folded away. */
const TOPICS_SHOWN = 8;

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * What the subject's reviewed past papers say: which topics are asked, how
 * often, how recently and for how many marks.
 */
export function ExamFocus({ subjectName, units, data }: Props) {
  const { papers, analytics, pendingQuestions } = data;
  const reviewed = papers.filter((p) => p.reviewed);
  const unreviewed = papers.filter((p) => !p.reviewed);
  const topicById = new Map(
    units.flatMap((unit) =>
      unit.topics.map((topic) => [
        topic.id,
        { title: topic.title, unit: unit.title },
      ]),
    ),
  );
  const topics = analytics.topics.filter((t) => topicById.has(t.topicId));

  return (
    <section aria-labelledby="exam-heading" className="mt-10">
      <h2 id="exam-heading" className="text-lg font-semibold">
        Past papers
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        {papers.length === 0
          ? "None yet"
          : `${plural(reviewed.length, "paper")} reviewed · ${plural(analytics.questionCount, "question")}`}
      </p>

      {papers.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed p-8 text-center">
          <FileClock
            aria-hidden
            className="mx-auto size-8 text-muted-foreground"
          />
          <p className="mt-3 font-medium">See which topics exams keep asking</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Upload {subjectName} past papers to the{" "}
            <Link
              href="/library"
              className="font-medium text-foreground underline"
            >
              library
            </Link>{" "}
            as &ldquo;Past paper&rdquo;. Once you review their questions, each
            topic shows how often it was asked and for how many marks.
          </p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Past papers">
          {papers.map((paper) => (
            <li key={paper.resourceId}>
              <Link
                href={`/library/${paper.resourceId}`}
                className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm hover:bg-muted/50"
              >
                <span className="font-medium">
                  {paperDate(paper) ?? paper.title}
                </span>
                {paper.reviewed ? (
                  <span className="text-muted-foreground">
                    {plural(paper.questionCount, "question")}
                  </span>
                ) : (
                  <Badge variant="outline">
                    {paper.status === "ready"
                      ? "Review questions"
                      : "Not ready"}
                  </Badge>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {reviewed.length > 0 && (
        <div className="mt-6">
          {!analytics.enoughEvidence && (
            <p className="mb-4 rounded-lg border border-dashed px-4 py-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">
                Not enough evidence for a study priority yet.
              </span>{" "}
              It needs at least {MIN_PAPERS_FOR_PRIORITY} reviewed papers;{" "}
              {reviewed.length === 1 ? "1 has" : `${reviewed.length} have`} been
              reviewed
              {unreviewed.length > 0 &&
                ` and ${unreviewed.length} more ${unreviewed.length === 1 ? "is" : "are"} waiting`}
              . Until then, here is what has been asked.
            </p>
          )}

          {units.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Add the syllabus to see which topics these questions cover.
            </p>
          ) : topics.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {pendingQuestions > 0
                ? "Matching questions to syllabus topics…"
                : "No questions matched a syllabus topic yet."}
            </p>
          ) : (
            <>
              <h3 className="font-medium">
                {analytics.enoughEvidence ? "Study priority" : "Asked so far"}
              </h3>
              <ol className="mt-3 divide-y rounded-xl border bg-card">
                {topics.slice(0, TOPICS_SHOWN).map((topic, i) => (
                  <TopicEvidenceRow
                    key={topic.topicId}
                    rank={i + 1}
                    topic={topic}
                    name={topicById.get(topic.topicId)!}
                    paperCount={analytics.paperCount}
                  />
                ))}
              </ol>
              {topics.length > TOPICS_SHOWN && (
                <details className="group mt-2">
                  <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
                    Show {plural(topics.length - TOPICS_SHOWN, "more topic")}
                  </summary>
                  <ol className="mt-2 divide-y rounded-xl border bg-card">
                    {topics.slice(TOPICS_SHOWN).map((topic, i) => (
                      <TopicEvidenceRow
                        key={topic.topicId}
                        rank={TOPICS_SHOWN + i + 1}
                        topic={topic}
                        name={topicById.get(topic.topicId)!}
                        paperCount={analytics.paperCount}
                      />
                    ))}
                  </ol>
                </details>
              )}
            </>
          )}

          <div className="mt-3 flex flex-col gap-1 text-xs text-muted-foreground">
            {analytics.enoughEvidence && topics.length > 0 && (
              <p>
                Priority weighs how often a topic was asked (
                {PRIORITY_WEIGHTS.frequency * 100}%), whether it was asked in
                the latest papers ({PRIORITY_WEIGHTS.recency * 100}%) and its
                marks ({PRIORITY_WEIGHTS.marks * 100}%). It describes past
                papers; it doesn&apos;t predict the next one.
              </p>
            )}
            {analytics.unmatchedCount > 0 && (
              <p>
                {plural(analytics.unmatchedCount, "question")} matched no topic.
                You can choose a topic for each on its paper&apos;s page.
              </p>
            )}
            {pendingQuestions > 0 && topics.length > 0 && (
              <p>{plural(pendingQuestions, "question")} still being matched…</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function questionHref(question: AskedQuestion) {
  return `/library/${question.resourceId}#question-${question.id}`;
}

function questionName(question: AskedQuestion) {
  return `${paperDate(question.paper) ?? question.paper.title} · Q${question.label}`;
}

function TopicEvidenceRow({
  rank,
  topic,
  name,
  paperCount,
}: {
  rank: number;
  topic: TopicEvidence;
  name: { title: string; unit: string };
  paperCount: number;
}) {
  const facts = [
    `Asked in ${topic.paperCount} of ${plural(paperCount, "paper")}`,
    topic.recentWindow > 0 &&
      topic.priority &&
      `${topic.recentHits} of the latest ${topic.recentWindow}`,
    topic.years.length > 0 && topic.years.join(", "),
    topic.knownMarks > 0 && plural(topic.knownMarks, "mark"),
  ].filter(Boolean);
  const score = topic.priority ? Math.round(topic.priority.score * 100) : null;

  return (
    <li>
      <details className="group">
        <summary className="grid cursor-pointer list-none grid-cols-[1.5rem_1fr_auto] items-start gap-x-3 gap-y-1 px-4 py-3 hover:bg-muted/50 sm:grid-cols-[1.5rem_1fr_10rem] [&::-webkit-details-marker]:hidden">
          <span className="text-sm text-muted-foreground tabular-nums">
            {rank}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1 text-sm font-medium">
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
              />
              <span className="truncate">{name.title}</span>
            </span>
            <span className="mt-0.5 block pl-5 text-xs text-muted-foreground">
              {name.unit} · {facts.join(" · ")}
            </span>
          </span>
          {score !== null ? (
            <span className="flex items-center gap-2 pt-1 max-sm:col-start-2 max-sm:pl-5">
              <span
                aria-hidden
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/15"
              >
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${Math.max(score, 2)}%` }}
                />
              </span>
              <span className="w-7 text-right text-xs text-foreground tabular-nums">
                <span className="sr-only">Priority </span>
                {score}
              </span>
            </span>
          ) : (
            <span className="pt-0.5 text-right text-xs text-muted-foreground tabular-nums max-sm:col-start-2 max-sm:pl-5 max-sm:text-left">
              {plural(topic.questions.length, "question")}
            </span>
          )}
        </summary>
        <div className="pr-4 pb-3 pl-9 sm:pl-14">
          <ul className="flex flex-col gap-1.5">
            {topic.questions.map((question) => (
              <li key={question.id} className="text-sm">
                <Link
                  href={questionHref(question)}
                  className="font-medium text-muted-foreground hover:text-foreground hover:underline"
                >
                  {questionName(question)}
                </Link>
                {question.marks !== null && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {plural(question.marks, "mark")}
                  </span>
                )}
                <p className="line-clamp-2 text-muted-foreground">
                  {question.text}
                </p>
              </li>
            ))}
          </ul>
          {topic.repeats.length > 0 && (
            <div className="mt-3">
              <p className="flex items-center gap-1.5 text-xs font-medium">
                <Repeat2 aria-hidden className="size-3.5" />
                Possibly asked again
              </p>
              <ul className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
                {topic.repeats.map(([newer, older]) => (
                  <li key={`${newer.id}-${older.id}`}>
                    <Link
                      href={questionHref(newer)}
                      className="hover:text-foreground hover:underline"
                    >
                      {questionName(newer)}
                    </Link>{" "}
                    looks like{" "}
                    <Link
                      href={questionHref(older)}
                      className="hover:text-foreground hover:underline"
                    >
                      {questionName(older)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </details>
    </li>
  );
}
