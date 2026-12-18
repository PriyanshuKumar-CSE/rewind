"use client";

import { Merge, Plus, Trash2 } from "lucide-react";
import { useActionState, useId, useState } from "react";
import { toast } from "sonner";

import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { type FormState, initialFormState } from "@/lib/form-state";
import type { DraftQuestion } from "@/lib/papers/extract";
import { MAX_QUESTIONS } from "@/lib/papers/extract";
import { runIndexing } from "@/lib/search/background-index";

import { saveReviewedPaper } from "./actions";

type Row = {
  key: string;
  label: string;
  section: string | null;
  page: string;
  text: string;
  marks: string;
};

const toRow = (q: DraftQuestion): Row => ({
  key: crypto.randomUUID(),
  label: q.label,
  section: q.section,
  page: q.pageNumber ? String(q.pageNumber) : "",
  text: q.text,
  marks: q.marks ? String(q.marks) : "",
});

/** The number after the last question's: "12" after "11(b)". */
function nextLabel(rows: Row[]): string {
  const last = rows.at(-1)?.label.match(/\d+/)?.[0];
  return last ? String(Number(last) + 1) : "1";
}

const toNumber = (value: string) => (value.trim() ? Number(value) : null);

type Props = {
  resourceId: string;
  pageCount: number;
  pageLabel: string;
  initial: {
    year: number | null;
    session: string | null;
    questions: DraftQuestion[];
  };
  /** Leaves the editor; omitted when there is nothing saved to go back to. */
  onCancel?: () => void;
  onSaved: () => void;
};

export function QuestionEditor({
  resourceId,
  pageCount,
  pageLabel,
  initial,
  onCancel,
  onSaved,
}: Props) {
  const [rows, setRows] = useState(() =>
    initial.questions.length
      ? initial.questions.map(toRow)
      : [
          toRow({
            label: "1",
            section: null,
            pageNumber: 1,
            text: "",
            marks: null,
          }),
        ],
  );
  const [year, setYear] = useState(initial.year ? String(initial.year) : "");
  const [session, setSession] = useState(initial.session ?? "");
  const ids = { year: useId(), session: useId() };

  const [state, formAction, saving] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await saveReviewedPaper(prev, formData);
      if (result.status === "success") {
        toast.success(result.message);
        onSaved();
        void runIndexing();
      }
      return result;
    },
    initialFormState,
  );

  const update = (key: string, patch: Partial<Row>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );

  const remove = (key: string) =>
    setRows((current) => current.filter((row) => row.key !== key));

  /** Joins a question split by mistake onto the one before it. */
  const mergeUp = (index: number) =>
    setRows((current) => {
      const previous = current[index - 1];
      const row = current[index];
      const merged: Row = {
        ...previous,
        text: [previous.text.trim(), row.text.trim()].filter(Boolean).join(" "),
        // A mark printed at the end belongs to the joined question.
        marks: row.marks || previous.marks,
      };
      return [
        ...current.slice(0, index - 1),
        merged,
        ...current.slice(index + 1),
      ];
    });

  const add = () =>
    setRows((current) => [
      ...current,
      toRow({
        label: nextLabel(current),
        section: current.at(-1)?.section ?? null,
        pageNumber: toNumber(current.at(-1)?.page ?? "") ?? null,
        text: "",
        marks: null,
      }),
    ]);

  const payload = JSON.stringify({
    year: toNumber(year),
    session: session.trim() || null,
    questions: rows.map((row) => ({
      label: row.label,
      section: row.section,
      pageNumber: toNumber(row.page),
      text: row.text,
      marks: toNumber(row.marks),
    })),
  });

  return (
    <form action={formAction} aria-label="Review questions">
      <input type="hidden" name="resourceId" value={resourceId} />
      <input type="hidden" name="paper" value={payload} />

      <div className="grid gap-4 sm:grid-cols-[10rem_14rem]">
        <Field>
          <FieldLabel htmlFor={ids.year}>Exam year</FieldLabel>
          <Input
            id={ids.year}
            type="number"
            inputMode="numeric"
            min={1950}
            max={2100}
            placeholder="2023"
            value={year}
            onChange={(event) => setYear(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={ids.session}>Session</FieldLabel>
          <Input
            id={ids.session}
            maxLength={60}
            placeholder="Nov/Dec"
            value={session}
            onChange={(event) => setSession(event.target.value)}
          />
        </Field>
      </div>

      <ol className="mt-5 flex flex-col gap-3">
        {rows.map((row, index) => {
          const n = index + 1;
          const startsSection =
            row.section && row.section !== rows[index - 1]?.section;
          return (
            <li key={row.key} className="flex flex-col gap-3">
              {startsSection && (
                <h3 className="mt-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {row.section}
                </h3>
              )}
              <div className="rounded-xl border bg-card p-3">
                <div className="flex items-start gap-2">
                  <Input
                    aria-label={`Question ${n} number`}
                    value={row.label}
                    maxLength={20}
                    onChange={(event) =>
                      update(row.key, { label: event.target.value })
                    }
                    className="w-20 shrink-0 font-medium"
                  />
                  <Textarea
                    aria-label={`Question ${n} text`}
                    value={row.text}
                    maxLength={5000}
                    rows={2}
                    onChange={(event) =>
                      update(row.key, { text: event.target.value })
                    }
                    className="min-h-8 text-sm leading-relaxed"
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 pl-22 text-xs text-muted-foreground max-sm:pl-0">
                  <label className="flex items-center gap-1.5">
                    Marks
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0.5}
                      max={500}
                      step={0.5}
                      value={row.marks}
                      onChange={(event) =>
                        update(row.key, { marks: event.target.value })
                      }
                      className="h-7 w-18 text-xs md:text-xs"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    {pageLabel}
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={pageCount}
                      value={row.page}
                      onChange={(event) =>
                        update(row.key, { page: event.target.value })
                      }
                      className="h-7 w-16 text-xs md:text-xs"
                    />
                  </label>
                  <span className="ml-auto flex items-center gap-1">
                    {index > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => mergeUp(index)}
                        aria-label={`Join question ${n} onto question ${n - 1}`}
                      >
                        <Merge aria-hidden />
                        Join with previous
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => remove(row.key)}
                      disabled={rows.length === 1}
                      aria-label={`Delete question ${n}`}
                      className="hover:text-destructive"
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <Button
        type="button"
        variant="outline"
        className="mt-3"
        onClick={add}
        disabled={rows.length >= MAX_QUESTIONS}
      >
        <Plus aria-hidden />
        Add question
      </Button>

      <div className="sticky bottom-0 z-10 -mx-1 mt-6 flex flex-col gap-3 border-t bg-background/95 px-1 py-3 backdrop-blur supports-backdrop-filter:bg-background/80">
        <FormMessage state={state} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {rows.length} {rows.length === 1 ? "question" : "questions"}
          </p>
          <div className="flex gap-2">
            {onCancel && (
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={saving}
              >
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save questions"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
