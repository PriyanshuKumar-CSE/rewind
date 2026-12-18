"use client";

import { CalendarDays } from "lucide-react";
import { useId, useState } from "react";

import { useServerAction } from "@/components/use-server-action";
import { Input } from "@/components/ui/input";
import { type IsoDate, relativeDays } from "@/lib/planner/dates";

import { saveExamDate } from "../../planner/actions";

/** The subject's exam date, saved as soon as it's picked. */
export function ExamDateField({
  subjectId,
  examDate,
  today,
}: {
  subjectId: string;
  examDate: IsoDate | null;
  today: IsoDate;
}) {
  const [pending, run] = useServerAction();
  const [value, setValue] = useState(examDate ?? "");
  const id = useId();
  const save = () => {
    if (value === (examDate ?? "")) return;
    run(() => saveExamDate(subjectId, value));
  };

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
      >
        <CalendarDays aria-hidden className="size-3.5" />
        Exam date
        {examDate && examDate >= today && (
          <span className="font-normal">· {relativeDays(examDate, today)}</span>
        )}
      </label>
      <Input
        id={id}
        type="date"
        value={value}
        disabled={pending}
        className="w-44"
        onChange={(event) => setValue(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          if (event.key === "Enter") save();
        }}
      />
    </div>
  );
}
