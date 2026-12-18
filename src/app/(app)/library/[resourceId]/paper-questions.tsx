"use client";

import { FileQuestion, Pencil, ScanText } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import type { ExamPaper, SavedQuestion, TopicOption } from "@/lib/data/papers";
import type { PaperDraft } from "@/lib/papers/extract";
import { paperDate } from "@/lib/papers/format";
import { useRefreshAfterIndexing } from "@/lib/search/use-refresh-after-indexing";

import { changeQuestionTopic } from "./actions";
import { QuestionEditor } from "./question-editor";

type Props = {
  resourceId: string;
  subject: { id: string; name: string } | null;
  pageCount: number;
  /** "Page" for PDFs, "Part" for text files. */
  pageLabel: string;
  saved: ExamPaper | null;
  /** Questions found in the text, offered when nothing is saved yet. */
  draft: PaperDraft | null;
  topics: TopicOption[];
};

export function PaperQuestions(props: Props) {
  const { saved, draft, subject } = props;
  const [editing, setEditing] = useState(false);
  useRefreshAfterIndexing();

  return (
    <section aria-labelledby="questions-heading" className="mt-8">
      {editing ? (
        <>
          <h2 id="questions-heading" className="text-lg font-semibold">
            Review questions
          </h2>
          <p className="mt-0.5 mb-5 max-w-2xl text-sm text-muted-foreground">
            Fix anything read wrongly: join questions that were split, delete
            instructions, and fill in marks where the paper shows them. Only
            what you save here is used for the subject&apos;s exam analysis.
          </p>
          <QuestionEditor
            resourceId={props.resourceId}
            pageCount={props.pageCount}
            pageLabel={props.pageLabel}
            initial={
              saved ?? draft ?? { year: null, session: null, questions: [] }
            }
            onCancel={() => setEditing(false)}
            onSaved={() => setEditing(false)}
          />
        </>
      ) : saved ? (
        <SavedQuestions
          {...props}
          saved={saved}
          onEdit={() => setEditing(true)}
        />
      ) : (
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-start gap-3">
            <ScanText
              aria-hidden
              className="mt-0.5 size-5 shrink-0 text-primary"
            />
            <div>
              <h2 id="questions-heading" className="font-medium">
                {draft?.questions.length
                  ? `${draft.questions.length} ${draft.questions.length === 1 ? "question" : "questions"} found`
                  : "No questions recognised yet"}
                {draft && paperDate(draft) && (
                  <span className="text-muted-foreground">
                    {" "}
                    · {paperDate(draft)}
                  </span>
                )}
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                {draft?.questions.length
                  ? `Review them to add this paper to ${subject ? `${subject.name}'s` : "your"} exam analysis: which topics are asked, how often and for how many marks.`
                  : "This paper's layout wasn't recognised. You can type the questions in, using the text below as a guide."}
              </p>
              <Button className="mt-4" onClick={() => setEditing(true)}>
                {draft?.questions.length ? "Review questions" : "Add questions"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function SavedQuestions({
  subject,
  pageLabel,
  saved,
  topics,
  onEdit,
}: Props & { saved: ExamPaper; onEdit: () => void }) {
  const unmatched = saved.questions.filter(
    (q) => q.embedded && q.topics.length === 0,
  ).length;
  const summary = [
    `${saved.questions.length} ${saved.questions.length === 1 ? "question" : "questions"}`,
    paperDate(saved) ?? "Year not set",
    unmatched > 0 && `${unmatched} not matched to a topic`,
  ]
    .filter(Boolean)
    .join(" · ");

  const groups: { section: string | null; questions: SavedQuestion[] }[] = [];
  for (const question of saved.questions) {
    const last = groups.at(-1);
    if (last && last.section === question.section)
      last.questions.push(question);
    else groups.push({ section: question.section, questions: [question] });
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="questions-heading" className="text-lg font-semibold">
            Questions
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{summary}</p>
        </div>
        <Button variant="outline" onClick={onEdit}>
          <Pencil aria-hidden />
          Edit questions
        </Button>
      </div>

      {!subject ? (
        <Hint>
          Assign this paper to a subject in the{" "}
          <Link href="/library" className="font-medium underline">
            library
          </Link>{" "}
          to match its questions to syllabus topics.
        </Hint>
      ) : topics.length === 0 ? (
        <Hint>
          <Link
            href={`/subjects/${subject.id}`}
            className="font-medium underline"
          >
            Add {subject.name}&apos;s syllabus
          </Link>{" "}
          to match these questions to its topics.
        </Hint>
      ) : null}

      <div className="mt-4 flex flex-col gap-5">
        {groups.map((group, i) => (
          <div key={`${group.section}-${i}`}>
            {group.section && (
              <h3 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {group.section}
              </h3>
            )}
            <ol className="divide-y rounded-xl border bg-card">
              {group.questions.map((question) => (
                <li
                  key={question.id}
                  id={`question-${question.id}`}
                  className="grid scroll-mt-20 gap-x-3 gap-y-1 px-4 py-3 first:rounded-t-xl last:rounded-b-xl target:bg-primary/5 sm:grid-cols-[4.5rem_1fr]"
                >
                  <span className="text-sm font-medium tabular-nums">
                    {question.label}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm leading-relaxed">{question.text}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
                      {question.marks !== null && (
                        <span>
                          {question.marks}{" "}
                          {question.marks === 1 ? "mark" : "marks"}
                        </span>
                      )}
                      {question.pageNumber !== null && (
                        <a
                          href={`#page-${question.pageNumber}`}
                          className="hover:text-foreground hover:underline"
                        >
                          {pageLabel} {question.pageNumber}
                        </a>
                      )}
                      {subject && topics.length > 0 && (
                        <TopicPicker question={question} topics={topics} />
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 flex items-start gap-2 rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
      <FileQuestion aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function TopicPicker({
  question,
  topics,
}: {
  question: SavedQuestion;
  topics: TopicOption[];
}) {
  const manual = question.topics.find((t) => t.manual)?.id ?? "";
  const [value, setValue] = useOptimistic(manual);
  const [pending, startTransition] = useTransition();

  const titleOf = (id: string) => topics.find((t) => t.id === id)?.title;
  const automatic = !question.embedded
    ? "Matching to a topic…"
    : manual
      ? "Match automatically"
      : question.topics.length
        ? `${question.topics
            .map((t) => titleOf(t.id))
            .filter(Boolean)
            .join(", ")} (automatic)`
        : "No topic matched (automatic)";

  const units = [...new Set(topics.map((t) => t.unitTitle))];

  return (
    <label className="flex min-w-0 items-center gap-1.5">
      <span className="shrink-0">Topic</span>
      <span className="w-72 max-w-[calc(100vw-8rem)]">
        <NativeSelect
          value={value}
          disabled={pending}
          onChange={(event) => {
            const next = event.target.value;
            startTransition(async () => {
              setValue(next);
              const result = await changeQuestionTopic(question.id, next);
              if (!result.ok) toast.error(result.error);
            });
          }}
          className="h-7 truncate text-xs md:text-xs"
        >
          <option value="">{automatic}</option>
          {units.map((unit) => (
            <optgroup key={unit} label={unit}>
              {topics
                .filter((t) => t.unitTitle === unit)
                .map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </NativeSelect>
      </span>
    </label>
  );
}
