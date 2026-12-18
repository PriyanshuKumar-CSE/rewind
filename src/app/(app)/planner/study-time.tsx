"use client";

import { Plus, X } from "lucide-react";
import { useActionState, useId, useState } from "react";
import { toast } from "sonner";

import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StudySettings } from "@/lib/data/planner";
import { type FormState, initialFormState } from "@/lib/form-state";
import {
  dayLabel,
  formatMinutes,
  type IsoDate,
  WEEKDAYS,
} from "@/lib/planner/dates";

import { saveAvailability } from "./actions";

const toHours = (minutes: number) =>
  String(Math.round((minutes / 60) * 100) / 100);

/** Hours free to study on each weekday, plus days off. */
export function StudyTime({
  settings,
  today,
}: {
  settings: StudySettings;
  today: IsoDate;
}) {
  const [hours, setHours] = useState(() =>
    settings.minutesByWeekday.map(toHours),
  );
  const [daysOff, setDaysOff] = useState(() =>
    settings.unavailableDates.filter((d) => d >= today),
  );
  const [newDayOff, setNewDayOff] = useState("");
  const dayOffId = useId();

  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await saveAvailability(prev, formData);
      if (result.status === "success") toast.success(result.message);
      return result;
    },
    initialFormState,
  );

  const weekly = hours.reduce((sum, h) => sum + (Number(h) || 0) * 60, 0);
  const addDayOff = () => {
    if (!newDayOff || daysOff.includes(newDayOff)) return;
    setDaysOff([...daysOff, newDayOff].sort());
    setNewDayOff("");
  };

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <fieldset>
        <legend className="text-sm font-medium">Hours free to study</legend>
        <div className="mt-2 grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((day, i) => (
            <label key={day} className="flex flex-col items-center gap-1">
              <span className="text-xs text-muted-foreground" aria-hidden>
                {day.slice(0, 2)}
              </span>
              <Input
                name="hours"
                type="number"
                inputMode="decimal"
                min={0}
                max={16}
                step={0.5}
                aria-label={`${day} hours`}
                value={hours[i]}
                onChange={(event) => {
                  const next = [...hours];
                  next[i] = event.target.value;
                  setHours(next);
                }}
                className="h-9 px-1 text-center tabular-nums"
              />
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {formatMinutes(weekly)} a week.
          {!settings.saved && " These are starting values; set your own."}
        </p>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium">Days off</legend>
        {daysOff.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {daysOff.map((date) => (
              <li
                key={date}
                className="inline-flex items-center gap-1 rounded-md border bg-muted/50 py-0.5 pr-0.5 pl-2 text-xs"
              >
                <input type="hidden" name="dayOff" value={date} />
                {dayLabel(date, today)}
                <button
                  type="button"
                  aria-label={`Remove ${dayLabel(date, today)}`}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  onClick={() => setDaysOff(daysOff.filter((d) => d !== date))}
                >
                  <X aria-hidden className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 flex gap-1.5">
          <Input
            id={dayOffId}
            type="date"
            min={today}
            aria-label="Add a day off"
            value={newDayOff}
            onChange={(event) => setNewDayOff(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addDayOff();
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={addDayOff}
            disabled={!newDayOff}
          >
            <Plus aria-hidden />
            Add
          </Button>
        </div>
      </fieldset>

      {state.status === "error" && <FormMessage state={state} />}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save study time"}
      </Button>
    </form>
  );
}
