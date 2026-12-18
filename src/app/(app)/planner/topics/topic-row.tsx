"use client";

import { Info } from "lucide-react";
import { useId, useOptimistic, useState } from "react";

import { useServerAction } from "@/components/use-server-action";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { PlannerTopic } from "@/lib/data/planner";
import { formatMinutes } from "@/lib/planner/dates";
import { FAMILIARITY_LABELS } from "@/lib/planner/estimate";
import { cn } from "@/lib/utils";

import { changeTopic } from "../actions";

const STATUS_LABELS = {
  not_started: "Not started",
  learning: "Learning",
  done: "Done",
} as const;

export function TopicRow({ topic }: { topic: PlannerTopic }) {
  const [pending, run] = useServerAction();
  const [status, setOptimisticStatus] = useOptimistic(topic.status);
  const [estimate, setEstimate] = useState(
    topic.override === null ? "" : String(topic.override),
  );
  const ids = useId();

  const update = (patch: Parameters<typeof changeTopic>[1]) =>
    run(() => changeTopic(topic.id, patch), { quiet: !patch.status });

  const saveEstimate = () => {
    const current = topic.override === null ? "" : String(topic.override);
    if (estimate.trim() === current) return;
    update({ estimate: estimate.trim() });
  };

  const done = status === "done";
  const range =
    topic.estimate.source === "yours"
      ? formatMinutes(topic.estimate.minutes)
      : `${formatMinutes(topic.estimate.low)}–${formatMinutes(topic.estimate.high)}`;

  return (
    <li
      className={cn(
        "grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_9rem_9rem_8rem] sm:items-center",
        pending && "opacity-70",
      )}
    >
      <div className="min-w-0">
        <p
          className={cn(
            "text-sm font-medium",
            done && "text-muted-foreground line-through",
          )}
          id={`${ids}-title`}
        >
          {topic.title}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span className="truncate">{topic.unitTitle}</span>
          {topic.priority !== null && topic.priority >= 0.5 && (
            <Badge variant="secondary" className="h-4 px-1.5 text-[0.65rem]">
              Asked often
            </Badge>
          )}
          {topic.studiedMinutes > 0 && (
            <span>· {formatMinutes(topic.studiedMinutes)} studied</span>
          )}
          {!done &&
            topic.studiedMinutes > 0 &&
            topic.remainingMinutes === 0 && (
              <span className="font-medium text-primary">
                · Estimated time studied. Done?
              </span>
            )}
        </p>
      </div>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground sm:sr-only">
          Progress
        </span>
        <NativeSelect
          aria-label={`Progress on ${topic.title}`}
          value={status}
          disabled={pending}
          onChange={(event) => {
            const next = event.target.value as PlannerTopic["status"];
            run(
              async () => {
                setOptimisticStatus(next);
                return changeTopic(topic.id, { status: next });
              },
              { quiet: next !== "done" },
            );
          }}
        >
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground sm:sr-only">
          How well you know it
        </span>
        <NativeSelect
          aria-label={`How well you know ${topic.title}`}
          value={topic.familiarity ?? ""}
          disabled={pending || done}
          onChange={(event) => update({ familiarity: event.target.value })}
        >
          <option value="">Not sure</option>
          {Object.entries(FAMILIARITY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </label>

      <div className="flex flex-col gap-1">
        <label
          htmlFor={`${ids}-estimate`}
          className="text-xs text-muted-foreground sm:sr-only"
        >
          Your time in minutes
        </label>
        <div className="flex items-center gap-1.5">
          <Input
            id={`${ids}-estimate`}
            type="number"
            inputMode="numeric"
            min={5}
            max={1200}
            step={5}
            placeholder={String(topic.estimate.minutes)}
            aria-describedby={`${ids}-why`}
            value={estimate}
            disabled={pending || done}
            onChange={(event) => setEstimate(event.target.value)}
            onBlur={saveEstimate}
            onKeyDown={(event) => {
              if (event.key === "Enter") saveEstimate();
            }}
            className="h-8 w-20 tabular-nums"
          />
          <span className="text-xs text-muted-foreground">min</span>
        </div>
        <details className="group text-xs text-muted-foreground">
          <summary
            id={`${ids}-why`}
            className="inline-flex cursor-pointer list-none items-center gap-1 hover:text-foreground [&::-webkit-details-marker]:hidden"
          >
            <Info aria-hidden className="size-3" />
            {range}
          </summary>
          <ul className="mt-1 flex flex-col gap-0.5">
            {topic.estimate.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </details>
      </div>
    </li>
  );
}
