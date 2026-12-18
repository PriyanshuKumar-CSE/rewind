"use client";

import {
  CircleAlert,
  CircleCheck,
  Copy,
  FileUp,
  LoaderCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";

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
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import type { Subject } from "@/lib/data/academic";
import {
  ACCEPT_ATTRIBUTE,
  MAX_FILE_BYTES,
  formatBytes,
} from "@/lib/resources/files";
import { type UploadResult, uploadResource } from "@/lib/resources/upload";
import { runIndexing } from "@/lib/search/background-index";
import { createClient } from "@/lib/supabase/client";
import {
  RESOURCE_KIND_LABELS,
  RESOURCE_KINDS,
  type ResourceKind,
} from "@/lib/validation/resources";

type Item = {
  key: string;
  name: string;
  state: "queued" | "working" | "done";
  result?: UploadResult;
};

function describe(result: UploadResult): {
  tone: "ok" | "warn" | "error";
  text: string;
} {
  switch (result.outcome) {
    case "uploaded":
      return result.status === "ready"
        ? { tone: "ok", text: "Uploaded and text extracted." }
        : {
            tone: "warn",
            text: "Uploaded. It's a scan or image, so its text will be read (OCR) in the background.",
          };
    case "duplicate":
      return {
        tone: "warn",
        text: `Already in your library as “${result.existingTitle}”. Skipped.`,
      };
    case "rejected":
    case "failed":
      return { tone: "error", text: result.reason };
  }
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjects: Subject[];
  defaultSubjectId: string | null;
};

export function UploadDialog({
  open,
  onOpenChange,
  subjects,
  defaultSubjectId,
}: Props) {
  const router = useRouter();
  const ids = { subject: useId(), kind: useId(), files: useId() };
  const [subjectId, setSubjectId] = useState(defaultSubjectId ?? "");
  const [kind, setKind] = useState<ResourceKind>("notes");
  const [files, setFiles] = useState<File[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [running, setRunning] = useState(false);

  const finished =
    items.length > 0 && items.every((item) => item.state === "done");

  async function start() {
    if (files.length === 0) return;
    const supabase = createClient();
    const queue: Item[] = files.map((file, i) => ({
      key: `${i}-${file.name}`,
      name: file.name,
      state: "queued",
    }));
    setItems(queue);
    setRunning(true);
    // One at a time: keeps memory low on phones and gives clear progress.
    for (const [i, file] of files.entries()) {
      setItems((current) =>
        current.map((item, j) =>
          j === i ? { ...item, state: "working" } : item,
        ),
      );
      let result: UploadResult;
      try {
        result = await uploadResource(supabase, file, {
          subjectId: subjectId || null,
          kind,
        });
      } catch {
        result = {
          outcome: "failed",
          reason: `Something went wrong with “${file.name}”.`,
        };
      }
      setItems((current) =>
        current.map((item, j) =>
          j === i ? { ...item, state: "done", result } : item,
        ),
      );
    }
    setRunning(false);
    router.refresh();
    void runIndexing();
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Keep the dialog open while files are still uploading.
        if (!running) onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload resources</DialogTitle>
          <DialogDescription>
            Text is extracted in your browser. Files go only to your private
            storage.
          </DialogDescription>
        </DialogHeader>

        {items.length === 0 ? (
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor={ids.subject}>Subject</FieldLabel>
                <NativeSelect
                  id={ids.subject}
                  value={subjectId}
                  onChange={(event) => setSubjectId(event.target.value)}
                >
                  <option value="">No subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor={ids.kind}>Type</FieldLabel>
                <NativeSelect
                  id={ids.kind}
                  value={kind}
                  onChange={(event) =>
                    setKind(event.target.value as ResourceKind)
                  }
                >
                  {RESOURCE_KINDS.map((value) => (
                    <option key={value} value={value}>
                      {RESOURCE_KIND_LABELS[value]}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor={ids.files}>Files</FieldLabel>
              <label
                htmlFor={ids.files}
                className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center text-sm hover:bg-muted/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
              >
                <FileUp aria-hidden className="size-6 text-muted-foreground" />
                {files.length > 0 ? (
                  <span className="font-medium">
                    {files.length === 1
                      ? files[0]?.name
                      : `${files.length} files selected`}
                  </span>
                ) : (
                  <span className="font-medium">Choose files</span>
                )}
                <span className="text-muted-foreground">
                  PDF, text, Markdown or images · up to{" "}
                  {formatBytes(MAX_FILE_BYTES)} each
                </span>
                <input
                  id={ids.files}
                  type="file"
                  multiple
                  accept={ACCEPT_ATTRIBUTE}
                  className="sr-only"
                  onChange={(event) =>
                    setFiles(Array.from(event.target.files ?? []))
                  }
                />
              </label>
              <FieldDescription>
                Scanned papers and photos are read in the background with text
                recognition (OCR), then become searchable.
              </FieldDescription>
            </Field>
          </FieldGroup>
        ) : (
          <ul
            aria-live="polite"
            className="flex max-h-80 flex-col gap-2 overflow-y-auto"
          >
            {items.map((item) => {
              const outcome = item.result ? describe(item.result) : null;
              return (
                <li
                  key={item.key}
                  className="flex items-start gap-3 rounded-lg border p-3 text-sm"
                >
                  {item.state !== "done" ? (
                    <LoaderCircle
                      aria-hidden
                      className={
                        item.state === "working"
                          ? "mt-0.5 size-4 shrink-0 animate-spin text-muted-foreground"
                          : "mt-0.5 size-4 shrink-0 text-muted-foreground/40"
                      }
                    />
                  ) : outcome?.tone === "ok" ? (
                    <CircleCheck
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-success"
                    />
                  ) : outcome?.tone === "warn" ? (
                    item.result?.outcome === "duplicate" ? (
                      <Copy
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 text-warning"
                      />
                    ) : (
                      <CircleAlert
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 text-warning"
                      />
                    )
                  ) : (
                    <CircleAlert
                      aria-hidden
                      className="mt-0.5 size-4 shrink-0 text-destructive"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.name}</p>
                    <p className="text-muted-foreground">
                      {item.state === "queued"
                        ? "Waiting…"
                        : item.state === "working"
                          ? "Uploading and extracting text…"
                          : outcome?.text}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <DialogFooter>
          {items.length === 0 ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={files.length === 0}
                onClick={start}
              >
                Upload {files.length > 1 ? `${files.length} files` : ""}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              disabled={!finished}
              onClick={() => onOpenChange(false)}
            >
              {finished ? "Done" : "Working…"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
