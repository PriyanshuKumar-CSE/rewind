"use client";

import {
  CalendarArrowUp,
  CalendarClock,
  Check,
  EllipsisVertical,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import Link from "next/link";
import { useId, useOptimistic, useState } from "react";

import { useServerAction } from "@/components/use-server-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SessionStatus, StudySession } from "@/lib/data/planner";
import { addDays, formatMinutes, type IsoDate } from "@/lib/planner/dates";
import { cn } from "@/lib/utils";

import { markSession, rescheduleSession } from "./actions";

type Props = {
  session: StudySession;
  today: IsoDate;
  /** Past sessions that were never done: offer to do them today. */
  missed?: boolean;
};

export function SessionRow({ session, today, missed = false }: Props) {
  const [pending, run] = useServerAction();
  const [status, setOptimisticStatus] = useOptimistic(session.status);
  const [moving, setMoving] = useState(false);

  const setStatus = (next: SessionStatus) =>
    run(
      async () => {
        setOptimisticStatus(next);
        return markSession(session.id, next);
      },
      // Ticking a box needs no toast; the row says it.
      { quiet: next === "done" },
    );
  const moveTo = (date: IsoDate) =>
    run(() => rescheduleSession(session.id, date), {
      onSuccess: () => setMoving(false),
    });

  const done = status === "done";
  const skipped = status === "skipped";
  const isRevision = session.kind === "revision";
  const title = isRevision
    ? `Revise ${session.subjectName}`
    : (session.topicTitle ?? "Study");

  return (
    <li
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 transition-colors sm:px-4",
        pending && "opacity-70",
      )}
    >
      <button
        type="button"
        onClick={() => setStatus(done ? "planned" : "done")}
        disabled={pending || skipped}
        aria-pressed={done}
        aria-label={done ? `Mark “${title}” not done` : `Mark “${title}” done`}
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40",
          done
            ? "border-success bg-success text-white"
            : "border-muted-foreground/40 hover:border-success hover:bg-success/10",
        )}
      >
        {done && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-sm font-medium",
            (done || skipped) && "text-muted-foreground line-through",
          )}
        >
          {session.topicTitle && !isRevision ? (
            <Link
              href={`/search?${new URLSearchParams({ q: session.topicTitle, subject: session.subjectId })}`}
              title="Find your notes on this topic"
              className="hover:underline"
            >
              {title}
            </Link>
          ) : (
            <Link
              href={`/subjects/${session.subjectId}`}
              title="Open the subject's syllabus and past papers"
              className="hover:underline"
            >
              {title}
            </Link>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          {!isRevision && (
            <Link
              href={`/subjects/${session.subjectId}`}
              className="truncate hover:text-foreground hover:underline"
            >
              {session.subjectName}
            </Link>
          )}
          {isRevision && <span>Past papers and weak topics</span>}
          {session.pinned && status === "planned" && (
            <span className="inline-flex items-center gap-1">
              · <CalendarClock aria-hidden className="size-3" /> Moved by you
            </span>
          )}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {isRevision && (
          <Badge variant="secondary" className="hidden sm:inline-flex">
            Revision
          </Badge>
        )}
        {skipped && <Badge variant="outline">Skipped</Badge>}
        <span className="w-16 text-right text-xs text-muted-foreground tabular-nums">
          {formatMinutes(session.minutes)}
        </span>
        {missed && status === "planned" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => moveTo(today)}
          >
            <CalendarArrowUp aria-hidden />
            Do today
          </Button>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`More for “${title}”`}
                disabled={pending}
              />
            }
          >
            <EllipsisVertical aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {status === "planned" ? (
              <>
                <DropdownMenuItem onClick={() => setStatus("done")}>
                  <Check aria-hidden />
                  Mark done
                </DropdownMenuItem>
                {session.date !== addDays(today, 1) && (
                  <DropdownMenuItem onClick={() => moveTo(addDays(today, 1))}>
                    <CalendarArrowUp aria-hidden />
                    Move to tomorrow
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => setMoving(true)}>
                  <CalendarClock aria-hidden />
                  Move to another day…
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setStatus("skipped")}>
                  <SkipForward aria-hidden />
                  Skip
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem onClick={() => setStatus("planned")}>
                <RotateCcw aria-hidden />
                {done ? "Mark not done" : "Undo skip"}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {moving && (
        <MoveDialog
          title={title}
          today={today}
          current={session.date < today ? today : session.date}
          pending={pending}
          onMove={moveTo}
          onClose={() => setMoving(false)}
        />
      )}
    </li>
  );
}

function MoveDialog({
  title,
  today,
  current,
  pending,
  onMove,
  onClose,
}: {
  title: string;
  today: IsoDate;
  current: IsoDate;
  pending: boolean;
  onMove: (date: IsoDate) => void;
  onClose: () => void;
}) {
  const [date, setDate] = useState(current);
  const inputId = useId();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (date) onMove(date);
          }}
        >
          <DialogHeader>
            <DialogTitle>Move session</DialogTitle>
            <DialogDescription>
              “{title}” moves to the day you pick and stays there when your plan
              updates.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex flex-col gap-2">
            <Label htmlFor={inputId}>Day</Label>
            <Input
              id={inputId}
              type="date"
              min={today}
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <DialogFooter className="mt-6">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !date}>
              {pending ? "Moving…" : "Move"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
