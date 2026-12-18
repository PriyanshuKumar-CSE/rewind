"use client";

import {
  Archive,
  ArchiveRestore,
  BookOpen,
  CalendarRange,
  EllipsisVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Period, Subject, SubjectStats } from "@/lib/data/academic";
import { daysBetween, type IsoDate } from "@/lib/planner/dates";
import { initialFormState } from "@/lib/form-state";

import { archiveSubject, removePeriod, removeSubject } from "./actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PeriodDialog } from "./period-dialog";
import { SubjectDialog } from "./subject-dialog";

type ActiveDialog =
  | { kind: "new-subject"; periodId: string | null }
  | { kind: "edit-subject"; subject: Subject }
  | { kind: "delete-subject"; subject: Subject }
  | { kind: "new-period" }
  | { kind: "edit-period"; period: Period }
  | { kind: "delete-period"; period: Period };

const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function formatRange(period: Period): string | null {
  const fmt = (iso: string) => dateFormat.format(new Date(`${iso}T00:00:00Z`));
  if (period.startsOn && period.endsOn)
    return `${fmt(period.startsOn)} – ${fmt(period.endsOn)}`;
  if (period.startsOn) return `From ${fmt(period.startsOn)}`;
  if (period.endsOn) return `Until ${fmt(period.endsOn)}`;
  return null;
}

export function SubjectsBoard({
  periods,
  subjects,
  stats,
  today,
}: {
  periods: Period[];
  subjects: Subject[];
  stats: Record<string, SubjectStats>;
  today: IsoDate;
}) {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  // Bumped on every open so each dialog mounts with fresh form state.
  const [dialogKey, setDialogKey] = useState(0);
  const [archivePending, startArchive] = useTransition();

  const open = (next: ActiveDialog) => {
    setDialogKey((key) => key + 1);
    setDialog(next);
  };
  const onOpenChange = (isOpen: boolean) => {
    if (!isOpen) setDialog(null);
  };

  const setArchived = (subject: Subject, archive: boolean) => {
    const formData = new FormData();
    formData.set("id", subject.id);
    formData.set("archive", String(archive));
    startArchive(async () => {
      const result = await archiveSubject(initialFormState, formData);
      if (result.status === "success") toast.success(result.message);
      else toast.error(result.message ?? "Something went wrong.");
    });
  };

  const active = subjects.filter((subject) => !subject.archivedAt);
  const archived = subjects.filter((subject) => subject.archivedAt);
  const knownPeriodIds = new Set(periods.map((period) => period.id));
  const unassigned = active.filter(
    (subject) => !subject.periodId || !knownPeriodIds.has(subject.periodId),
  );
  const isEmpty = subjects.length === 0 && periods.length === 0;

  const subjectCard = (subject: Subject) => (
    <SubjectCard
      key={subject.id}
      subject={subject}
      stats={stats[subject.id]}
      today={today}
      busy={archivePending}
      onEdit={() => open({ kind: "edit-subject", subject })}
      onDelete={() => open({ kind: "delete-subject", subject })}
      onArchive={(archive) => setArchived(subject, archive)}
    />
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Subjects</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything in Rewind is organised around your subjects.
          </p>
        </div>
        {!isEmpty && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => open({ kind: "new-period" })}
            >
              <CalendarRange aria-hidden />
              New semester
            </Button>
            <Button
              onClick={() => open({ kind: "new-subject", periodId: null })}
            >
              <Plus aria-hidden />
              New subject
            </Button>
          </div>
        )}
      </div>

      {isEmpty ? (
        <section className="mt-10 flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center">
          <BookOpen aria-hidden className="size-8 text-muted-foreground" />
          <h2 className="mt-4 font-medium">Add your first subject</h2>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            Start with a subject you have exams in. You can group subjects into
            semesters now or later.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button
              onClick={() => open({ kind: "new-subject", periodId: null })}
            >
              <Plus aria-hidden />
              New subject
            </Button>
            <Button
              variant="outline"
              onClick={() => open({ kind: "new-period" })}
            >
              <CalendarRange aria-hidden />
              New semester
            </Button>
          </div>
        </section>
      ) : (
        <div className="mt-8 flex flex-col gap-10">
          {periods.map((period) => {
            const inPeriod = active.filter(
              (subject) => subject.periodId === period.id,
            );
            const range = formatRange(period);
            return (
              <section key={period.id} aria-labelledby={`period-${period.id}`}>
                <div className="flex items-center justify-between gap-3 border-b pb-2">
                  <div className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-3">
                    <h2
                      id={`period-${period.id}`}
                      className="truncate font-medium"
                    >
                      {period.name}
                    </h2>
                    {range && (
                      <span className="text-sm text-muted-foreground">
                        {range}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        open({ kind: "new-subject", periodId: period.id })
                      }
                    >
                      <Plus aria-hidden />
                      Add subject
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Options for ${period.name}`}
                          />
                        }
                      >
                        <EllipsisVertical aria-hidden />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => open({ kind: "edit-period", period })}
                        >
                          <Pencil aria-hidden />
                          Edit semester
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() =>
                            open({ kind: "delete-period", period })
                          }
                        >
                          <Trash2 aria-hidden />
                          Delete semester
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                {inPeriod.length > 0 ? (
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {inPeriod.map(subjectCard)}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-muted-foreground">
                    No subjects in this semester yet.
                  </p>
                )}
              </section>
            );
          })}

          {unassigned.length > 0 && (
            <section aria-labelledby="unassigned-heading">
              <h2 id="unassigned-heading" className="border-b pb-2 font-medium">
                {periods.length > 0 ? "No semester" : "All subjects"}
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {unassigned.map(subjectCard)}
              </ul>
            </section>
          )}

          {archived.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
                Archived ({archived.length})
              </summary>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {archived.map(subjectCard)}
              </ul>
            </details>
          )}
        </div>
      )}

      {dialog?.kind === "new-subject" && (
        <SubjectDialog
          key={dialogKey}
          open
          onOpenChange={onOpenChange}
          periods={periods}
          defaultPeriodId={dialog.periodId}
        />
      )}
      {dialog?.kind === "edit-subject" && (
        <SubjectDialog
          key={dialogKey}
          open
          onOpenChange={onOpenChange}
          periods={periods}
          subject={dialog.subject}
        />
      )}
      {(dialog?.kind === "new-period" || dialog?.kind === "edit-period") && (
        <PeriodDialog
          key={dialogKey}
          open
          onOpenChange={onOpenChange}
          period={dialog.kind === "edit-period" ? dialog.period : undefined}
        />
      )}
      {dialog?.kind === "delete-subject" && (
        <ConfirmDialog
          key={dialogKey}
          open
          onOpenChange={onOpenChange}
          title={`Delete “${dialog.subject.name}”?`}
          description="This permanently deletes the subject. To keep it but hide it, archive it instead."
          confirmLabel="Delete subject"
          pendingLabel="Deleting…"
          fields={{ id: dialog.subject.id }}
          action={removeSubject}
        />
      )}
      {dialog?.kind === "delete-period" && (
        <ConfirmDialog
          key={dialogKey}
          open
          onOpenChange={onOpenChange}
          title={`Delete “${dialog.period.name}”?`}
          description="The semester is deleted. Its subjects are kept and moved to “No semester”."
          confirmLabel="Delete semester"
          pendingLabel="Deleting…"
          fields={{ id: dialog.period.id }}
          action={removePeriod}
        />
      )}
    </>
  );
}

type SubjectCardProps = {
  subject: Subject;
  stats: SubjectStats | undefined;
  today: IsoDate;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onArchive: (archive: boolean) => void;
};

function SubjectCard({
  subject,
  stats,
  today,
  busy,
  onEdit,
  onDelete,
  onArchive,
}: SubjectCardProps) {
  const isArchived = Boolean(subject.archivedAt);
  return (
    <li className="relative flex items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-foreground/20 hover:bg-muted/30">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate font-medium">
            {/* The link covers the card; the menu sits above it. */}
            <Link
              href={`/subjects/${subject.id}`}
              className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              {subject.name}
            </Link>
          </h3>
          {subject.code && <Badge variant="secondary">{subject.code}</Badge>}
          {isArchived && <Badge variant="outline">Archived</Badge>}
        </div>
        {subject.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
            {subject.description}
          </p>
        )}
        <SubjectFacts subject={subject} stats={stats} today={today} />
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Options for ${subject.name}`}
              disabled={busy}
              className="relative z-10"
            />
          }
        >
          <EllipsisVertical aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onEdit}>
            <Pencil aria-hidden />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onArchive(!isArchived)}>
            {isArchived ? (
              <ArchiveRestore aria-hidden />
            ) : (
              <Archive aria-hidden />
            )}
            {isArchived ? "Restore" : "Archive"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash2 aria-hidden />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function SubjectFacts({
  subject,
  stats,
  today,
}: {
  subject: Subject;
  stats: SubjectStats | undefined;
  today: IsoDate;
}) {
  const days =
    subject.examDate !== null ? daysBetween(today, subject.examDate) : null;
  const share =
    stats && stats.topics > 0
      ? Math.round((stats.topicsDone / stats.topics) * 100)
      : null;
  const facts = [
    stats?.files
      ? `${stats.files} ${stats.files === 1 ? "file" : "files"}`
      : "No files",
    stats?.topics
      ? `${stats.topicsDone}/${stats.topics} topics done`
      : "No syllabus",
  ];
  return (
    <div className="mt-3">
      {share !== null && (
        <div
          className="mb-2 h-1 overflow-hidden rounded-full bg-muted"
          aria-hidden
        >
          <div
            className="h-full rounded-full bg-success"
            style={{ width: `${share}%` }}
          />
        </div>
      )}
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        {days !== null && days >= 0 && !subject.archivedAt && (
          <Badge
            variant="outline"
            className={
              days <= 7 ? "border-warning/60 bg-warning/10" : undefined
            }
          >
            {days === 0
              ? "Exam today"
              : days === 1
                ? "Exam tomorrow"
                : `Exam in ${days} days`}
          </Badge>
        )}
        {facts.join(" · ")}
      </p>
    </div>
  );
}
