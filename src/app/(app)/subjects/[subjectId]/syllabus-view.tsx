"use client";

import { Check, ChevronRight, ListTree, Pencil } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState } from "react";

import { useServerAction } from "@/components/use-server-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  SyllabusSource,
  SyllabusTopic,
  SyllabusUnitView,
} from "@/lib/data/syllabus";
import { useRefreshAfterIndexing } from "@/lib/search/use-refresh-after-indexing";
import { toOutline } from "@/lib/syllabus/parse";
import { cn } from "@/lib/utils";

import { changeTopic } from "../../planner/actions";
import { SyllabusDialog } from "./syllabus-dialog";

type Props = {
  subjectId: string;
  units: SyllabusUnitView[];
  sources: SyllabusSource[];
  fileCount: number;
};

/** Pages shown under a topic before "and N more". */
const PAGES_SHOWN = 5;

export function SyllabusView({ subjectId, units, sources, fileCount }: Props) {
  const [dialogKey, setDialogKey] = useState<number | null>(null);
  useRefreshAfterIndexing();

  const topics = units.flatMap((unit) => unit.topics);
  const covered = topics.filter((topic) => topic.pages.length > 0).length;
  const done = topics.filter((topic) => topic.status === "done").length;
  const openDialog = () => setDialogKey(Date.now());

  return (
    <section aria-labelledby="syllabus-heading" className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="syllabus-heading" className="text-lg font-semibold">
            Syllabus
          </h2>
          {units.length > 0 && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {covered} of {topics.length} topics have material in your{" "}
              {fileCount === 1 ? "file" : `${fileCount} files`} · {done} done
            </p>
          )}
        </div>
        {units.length > 0 && (
          <Button variant="outline" onClick={openDialog}>
            <Pencil aria-hidden />
            Edit syllabus
          </Button>
        )}
      </div>

      {units.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed p-8 text-center">
          <ListTree
            aria-hidden
            className="mx-auto size-8 text-muted-foreground"
          />
          <p className="mt-3 font-medium">Add your syllabus</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Rewind splits it into units and topics, then shows which of your
            notes and past papers cover each topic, and which topics have
            nothing yet.
          </p>
          <Button className="mt-4" onClick={openDialog}>
            Add syllabus
          </Button>
        </div>
      ) : (
        <ol className="mt-4 flex flex-col gap-4">
          {units.map((unit) => (
            <UnitCard key={unit.id} unit={unit} />
          ))}
        </ol>
      )}

      {fileCount === 0 && units.length > 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          No files are linked to this subject yet.{" "}
          <Link href="/library" className="font-medium underline">
            Upload or assign files in the library
          </Link>{" "}
          to see which topics they cover.
        </p>
      )}

      {dialogKey !== null && (
        <SyllabusDialog
          key={dialogKey}
          open
          onOpenChange={(open) => !open && setDialogKey(null)}
          subjectId={subjectId}
          currentOutline={
            units.length
              ? toOutline(
                  units.map((unit) => ({
                    title: unit.title,
                    topics: unit.topics.map((topic) => topic.title),
                  })),
                )
              : null
          }
          sources={sources}
        />
      )}
    </section>
  );
}

function UnitCard({ unit }: { unit: SyllabusUnitView }) {
  const covered = unit.topics.filter((topic) => topic.pages.length > 0).length;
  return (
    <li className="rounded-xl border bg-card">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3">
        <h3 className="font-medium">{unit.title}</h3>
        {unit.topics.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {covered}/{unit.topics.length} covered
          </span>
        )}
      </div>
      {unit.topics.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">
          No topics listed.
        </p>
      ) : (
        <ul className="divide-y">
          {unit.topics.map((topic) => (
            <TopicRow key={topic.id} topic={topic} />
          ))}
        </ul>
      )}
    </li>
  );
}

function DoneToggle({ topic }: { topic: SyllabusTopic }) {
  const [pending, run] = useServerAction();
  const [status, setStatus] = useOptimistic(topic.status);
  const done = status === "done";
  return (
    <button
      type="button"
      aria-pressed={done}
      aria-label={
        done ? `Mark “${topic.title}” not done` : `Mark “${topic.title}” done`
      }
      disabled={pending}
      onClick={() =>
        run(
          async () => {
            const next = done ? "learning" : "done";
            setStatus(next);
            return changeTopic(topic.id, { status: next });
          },
          { quiet: true },
        )
      }
      className={cn(
        "ml-3 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:ml-4",
        done
          ? "border-success bg-success text-white"
          : "border-muted-foreground/40 hover:border-success hover:bg-success/10",
      )}
    >
      {done && <Check aria-hidden className="size-3" strokeWidth={3} />}
    </button>
  );
}

function TopicRow({ topic }: { topic: SyllabusTopic }) {
  const status = !topic.matched ? (
    <Badge variant="outline">Matching…</Badge>
  ) : topic.pages.length === 0 ? (
    <Badge variant="outline" className="text-muted-foreground">
      No material yet
    </Badge>
  ) : (
    <Badge variant="secondary" className="text-success">
      {topic.pages.length === 1 ? "1 page" : `${topic.pages.length} pages`}
    </Badge>
  );

  const title = (
    <span
      className={cn(
        topic.status === "done" && "text-muted-foreground line-through",
      )}
    >
      {topic.title}
    </span>
  );

  if (topic.pages.length === 0) {
    return (
      <li className="flex items-center">
        <DoneToggle topic={topic} />
        <div className="flex min-w-0 flex-1 items-center justify-between gap-3 py-2.5 pr-4 pl-3 text-sm">
          {title}
          {status}
        </div>
      </li>
    );
  }

  return (
    <li className="flex items-start">
      <span className="flex h-10 items-center">
        <DoneToggle topic={topic} />
      </span>
      <details className="group min-w-0 flex-1">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-2.5 pr-4 pl-3 text-sm hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-1.5">
            <ChevronRight
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90 motion-reduce:transition-none"
            />
            {title}
          </span>
          {status}
        </summary>
        <ul className="flex flex-col gap-1 px-4 pb-3 pl-9">
          {topic.pages.slice(0, PAGES_SHOWN).map((page) => (
            <li key={`${page.resourceId}:${page.pageNumber}`}>
              <Link
                href={`/library/${page.resourceId}#page-${page.pageNumber}`}
                className="text-sm text-muted-foreground hover:text-foreground hover:underline"
              >
                {page.resourceTitle} ·{" "}
                {page.mimeType === "application/pdf" ? "Page" : "Part"}{" "}
                {page.pageNumber}
              </Link>
            </li>
          ))}
          {topic.pages.length > PAGES_SHOWN && (
            <li className="text-xs text-muted-foreground">
              and {topic.pages.length - PAGES_SHOWN} more
            </li>
          )}
        </ul>
      </details>
    </li>
  );
}
