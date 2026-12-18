"use client";

import Link from "next/link";
import { useState } from "react";

import { useServerAction } from "@/components/use-server-action";
import { Input } from "@/components/ui/input";
import {
  dayLabel,
  formatMinutes,
  type IsoDate,
  relativeDays,
} from "@/lib/planner/dates";
import { cn } from "@/lib/utils";

import { saveExamDate } from "./actions";

export type ExamRow = {
  id: string;
  name: string;
  examDate: IsoDate | null;
  /** Share of the needed time that fits before the exam, 0 to 1. */
  fit: number | null;
  shortMinutes: number;
  topicsLeft: number;
};

/** Each subject's exam date, saved as soon as it's picked. */
export function ExamDates({
  rows,
  today,
}: {
  rows: ExamRow[];
  today: IsoDate;
}) {
  return (
    <ul className="divide-y">
      {rows.map((row) => (
        <ExamDateRow key={row.id} row={row} today={today} />
      ))}
    </ul>
  );
}

function ExamDateRow({ row, today }: { row: ExamRow; today: IsoDate }) {
  const [pending, run] = useServerAction();
  const [value, setValue] = useState(row.examDate ?? "");
  const save = (next: string) => {
    if (next === (row.examDate ?? "")) return;
    run(() => saveExamDate(row.id, next));
  };

  const past = row.examDate !== null && row.examDate < today;
  const inputId = `exam-${row.id}`;

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="truncate text-sm font-medium">
          {row.name}
        </label>
        {row.examDate && !past && (
          <span className="shrink-0 text-xs text-muted-foreground">
            {relativeDays(row.examDate, today)}
          </span>
        )}
      </div>
      <Input
        id={inputId}
        type="date"
        className={cn("mt-1.5", !row.examDate && "border-dashed")}
        value={value}
        disabled={pending}
        aria-describedby={`${inputId}-status`}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => save(value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") save(value);
        }}
      />
      <p id={`${inputId}-status`} className="mt-1.5 text-xs">
        <ExamStatus row={row} today={today} past={past} />
      </p>
    </li>
  );
}

function ExamStatus({
  row,
  today,
  past,
}: {
  row: ExamRow;
  today: IsoDate;
  past: boolean;
}) {
  if (!row.examDate) {
    return (
      <span className="text-muted-foreground">
        Add the date to plan{" "}
        {row.topicsLeft === 1 ? "its topic" : `its ${row.topicsLeft} topics`}.
      </span>
    );
  }
  if (past) {
    return (
      <span className="text-muted-foreground">
        Exam was {dayLabel(row.examDate, today)}. Archive the subject on{" "}
        <Link href="/subjects" className="underline">
          Subjects
        </Link>{" "}
        when you&apos;re done with it.
      </span>
    );
  }
  if (row.examDate === today) {
    return <span className="font-medium">Exam today. Good luck!</span>;
  }
  if (row.topicsLeft === 0) {
    return <span className="text-success">Every topic is done.</span>;
  }
  if (row.fit === null) return null;
  if (row.shortMinutes === 0) {
    return <span className="text-success">On track: everything fits.</span>;
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden className="size-2 shrink-0 rounded-full bg-warning" />
      <span>
        <span className="font-medium">
          {Math.round(row.fit * 100)}% fits before the exam.
        </span>{" "}
        <span className="text-muted-foreground">
          {formatMinutes(row.shortMinutes)} short.
        </span>
      </span>
    </span>
  );
}
