"use client";

import {
  EllipsisVertical,
  ExternalLink,
  FileText,
  FolderOpen,
  Pencil,
  RotateCw,
  Trash2,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NativeSelect } from "@/components/ui/native-select";
import type { Subject } from "@/lib/data/academic";
import type { Resource } from "@/lib/data/resources";
import { formatBytes } from "@/lib/resources/files";
import { processResource } from "@/lib/resources/upload";
import { runIndexing } from "@/lib/search/background-index";
import { useRefreshAfterIndexing } from "@/lib/search/use-refresh-after-indexing";
import { createClient } from "@/lib/supabase/client";
import { RESOURCE_KIND_LABELS } from "@/lib/validation/resources";

import { removeResource } from "./actions";
import { ResourceDialog } from "./resource-dialog";
import { StatusBadge } from "./status-badge";
import { UploadDialog } from "./upload-dialog";

export type LibraryItem = Resource & {
  /** Processing stopped part-way (e.g. the tab was closed). */
  interrupted: boolean;
};

type ActiveDialog =
  | { kind: "upload" }
  | { kind: "edit"; resource: Resource }
  | { kind: "delete"; resource: Resource };

const dateFormat = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

type Props = {
  items: LibraryItem[];
  subjects: Subject[];
  subjectFilter: string | null;
};

export function LibraryView({ items, subjects, subjectFilter }: Props) {
  const router = useRouter();
  const filterId = useId();
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);
  const [dialogKey, setDialogKey] = useState(0);
  const [retrying, startRetry] = useTransition();
  // Scans become ready when background OCR finishes.
  useRefreshAfterIndexing();

  const subjectNames = new Map(
    subjects.map((subject) => [subject.id, subject.name]),
  );
  const filterName = subjectFilter ? subjectNames.get(subjectFilter) : null;

  const open = (next: ActiveDialog) => {
    setDialogKey((key) => key + 1);
    setDialog(next);
  };
  const onOpenChange = (isOpen: boolean) => {
    if (!isOpen) setDialog(null);
  };

  const retry = (resource: Resource) => {
    startRetry(async () => {
      try {
        const status = await processResource(createClient(), resource);
        toast.success(
          status === "ready"
            ? "Text extracted."
            : "No text layer found. Its text will be read with OCR.",
        );
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Processing failed again.",
        );
      }
      router.refresh();
      void runIndexing();
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your notes, past papers and syllabi, with the text extracted for
            search.
          </p>
        </div>
        <Button onClick={() => open({ kind: "upload" })}>
          <Upload aria-hidden />
          Upload
        </Button>
      </div>

      {subjects.length > 0 && (
        <div className="mt-6 flex items-center gap-2">
          <label htmlFor={filterId} className="text-sm text-muted-foreground">
            Subject
          </label>
          <NativeSelect
            id={filterId}
            wrapperClassName="w-56 max-w-full"
            value={subjectFilter ?? ""}
            onChange={(event) => {
              const value = event.target.value;
              router.push(value ? `/library?subject=${value}` : "/library");
            }}
          >
            <option value="">All subjects</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}

      {items.length === 0 ? (
        <section className="mt-8 flex flex-col items-center rounded-xl border border-dashed px-6 py-14 text-center">
          <FolderOpen aria-hidden className="size-8 text-muted-foreground" />
          <h2 className="mt-4 font-medium">
            {filterName
              ? `Nothing in ${filterName} yet`
              : "Your library is empty"}
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            Upload lecture notes, previous-year papers or your syllabus. PDFs
            and text files become searchable right away.
          </p>
          <Button className="mt-6" onClick={() => open({ kind: "upload" })}>
            <Upload aria-hidden />
            Upload files
          </Button>
        </section>
      ) : (
        <ul className="mt-6 divide-y rounded-xl border bg-card">
          {items.map((item) => {
            const subjectName = item.subjectId
              ? subjectNames.get(item.subjectId)
              : null;
            const canRetry = item.status === "failed" || item.interrupted;
            return (
              <li key={item.id} className="flex items-start gap-3 p-4">
                <FileText
                  aria-hidden
                  className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/library/${item.id}`}
                      className="truncate font-medium hover:underline"
                    >
                      {item.title}
                    </Link>
                    <StatusBadge
                      status={item.interrupted ? "interrupted" : item.status}
                    />
                  </div>
                  <p className="mt-1 flex flex-wrap gap-x-2 text-sm text-muted-foreground">
                    <span>{RESOURCE_KIND_LABELS[item.kind]}</span>
                    <span aria-hidden>·</span>
                    <span>{subjectName ?? "No subject"}</span>
                    <span aria-hidden>·</span>
                    <span>{formatBytes(item.sizeBytes)}</span>
                    {item.pageCount !== null &&
                      item.mimeType === "application/pdf" && (
                        <>
                          <span aria-hidden>·</span>
                          <span>
                            {item.pageCount}{" "}
                            {item.pageCount === 1 ? "page" : "pages"}
                          </span>
                        </>
                      )}
                    <span aria-hidden>·</span>
                    <time dateTime={item.createdAt}>
                      {dateFormat.format(new Date(item.createdAt))}
                    </time>
                  </p>
                  {item.status === "failed" && item.statusMessage && (
                    <p className="mt-1.5 text-sm text-destructive">
                      {item.statusMessage}
                    </p>
                  )}
                  {item.status === "needs_ocr" && item.statusMessage && (
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      {item.statusMessage}
                    </p>
                  )}
                </div>
                {canRetry && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={retrying}
                    onClick={() => retry(item)}
                  >
                    <RotateCw aria-hidden />
                    Retry
                  </Button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Options for ${item.title}`}
                      />
                    }
                  >
                    <EllipsisVertical aria-hidden />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {item.status !== "uploading" && (
                      <DropdownMenuItem
                        render={
                          <a
                            href={`/library/${item.id}/file`}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        }
                      >
                        <ExternalLink aria-hidden />
                        Open original
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onClick={() => open({ kind: "edit", resource: item })}
                    >
                      <Pencil aria-hidden />
                      Edit details
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => open({ kind: "delete", resource: item })}
                    >
                      <Trash2 aria-hidden />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      )}

      {items.length > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          {items.length} {items.length === 1 ? "resource" : "resources"}
          {filterName ? ` in ${filterName}` : ""}
          {items.some((item) => item.status === "needs_ocr") && (
            <>
              {" · "}
              <Badge variant="secondary" className="align-middle">
                Scan
              </Badge>{" "}
              items become searchable once their text has been read (OCR).
            </>
          )}
        </p>
      )}

      {dialog?.kind === "upload" && (
        <UploadDialog
          key={dialogKey}
          open
          onOpenChange={onOpenChange}
          subjects={subjects.filter((subject) => !subject.archivedAt)}
          defaultSubjectId={subjectFilter}
        />
      )}
      {dialog?.kind === "edit" && (
        <ResourceDialog
          key={dialogKey}
          open
          onOpenChange={onOpenChange}
          resource={dialog.resource}
          subjects={subjects}
        />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog
          key={dialogKey}
          open
          onOpenChange={onOpenChange}
          title={`Delete “${dialog.resource.title}”?`}
          description="This permanently deletes the file and its extracted text."
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          fields={{ id: dialog.resource.id }}
          action={removeResource}
        />
      )}
    </>
  );
}
