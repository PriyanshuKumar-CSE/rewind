"use client";

import { ArrowLeft, Wand2 } from "lucide-react";
import { useActionState, useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { SyllabusSource } from "@/lib/data/syllabus";
import { type FormState, initialFormState } from "@/lib/form-state";
import { runIndexing } from "@/lib/search/background-index";
import { parseOutline, parseSyllabus, toOutline } from "@/lib/syllabus/parse";

import { loadSyllabusText, saveSyllabusOutline } from "./actions";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjectId: string;
  /** The saved syllabus as an outline, when editing. */
  currentOutline: string | null;
  sources: SyllabusSource[];
};

const EXAMPLE = `UNIT I INTRODUCTION 9
Purpose of database systems – Views of data – Data models
UNIT II SQL 9
Basic queries – Joins – Nested queries`;

export function SyllabusDialog({
  open,
  onOpenChange,
  subjectId,
  currentOutline,
  sources,
}: Props) {
  const [step, setStep] = useState<"source" | "review">(
    currentOutline ? "review" : "source",
  );
  const [outline, setOutline] = useState(currentOutline ?? "");
  const [pasted, setPasted] = useState("");
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? "");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [loadingSource, startLoading] = useTransition();
  const ids = { paste: useId(), source: useId(), outline: useId() };

  const [state, formAction, saving] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await saveSyllabusOutline(prev, formData);
      if (result.status === "success") {
        toast.success(result.message);
        onOpenChange(false);
        void runIndexing();
      }
      return result;
    },
    initialFormState,
  );

  const draftFrom = (text: string) => {
    const units = parseSyllabus(text);
    if (units.length === 0) {
      setDraftError("No units or topics were found in that text.");
      return;
    }
    setDraftError(null);
    setOutline(toOutline(units));
    setStep("review");
  };

  const draftFromSource = () =>
    startLoading(async () => {
      const result = await loadSyllabusText(sourceId);
      if (result.ok) draftFrom(result.text);
      else setDraftError(result.error);
    });

  const preview = parseOutline(outline);
  const topicCount = preview.ok
    ? preview.units.reduce((n, unit) => n + unit.topics.length, 0)
    : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {currentOutline ? "Edit syllabus" : "Add syllabus"}
          </DialogTitle>
          <DialogDescription>
            {step === "source"
              ? "Paste the syllabus or use an uploaded copy. You'll review the units and topics before saving."
              : "Check the units and topics. Lines starting with # are units; every other line is a topic in the unit above it."}
          </DialogDescription>
        </DialogHeader>

        {step === "source" ? (
          <div className="flex flex-col gap-5">
            {sources.length > 0 && (
              <Field>
                <FieldLabel htmlFor={ids.source}>
                  Use an uploaded syllabus
                </FieldLabel>
                <div className="flex gap-2">
                  <NativeSelect
                    id={ids.source}
                    value={sourceId}
                    onChange={(event) => setSourceId(event.target.value)}
                  >
                    {sources.map((source) => (
                      <option key={source.id} value={source.id}>
                        {source.title}
                      </option>
                    ))}
                  </NativeSelect>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={draftFromSource}
                    disabled={!sourceId || loadingSource}
                  >
                    {loadingSource ? "Reading…" : "Use this file"}
                  </Button>
                </div>
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor={ids.paste}>
                {sources.length > 0 ? "Or paste the text" : "Syllabus text"}
              </FieldLabel>
              <Textarea
                id={ids.paste}
                value={pasted}
                onChange={(event) => setPasted(event.target.value)}
                rows={10}
                placeholder={EXAMPLE}
                className="max-h-80 font-mono text-xs"
              />
              <FieldDescription>
                Units are found from headings like &ldquo;UNIT I&rdquo;,
                &ldquo;Module 2&rdquo; or &ldquo;Chapter 3&rdquo;. Topics can be
                separated by dashes, semicolons, bullets or new lines.
              </FieldDescription>
            </Field>
            {draftError && (
              <p role="alert" className="text-sm text-destructive">
                {draftError}
              </p>
            )}
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>
                Cancel
              </DialogClose>
              <Button
                type="button"
                onClick={() => draftFrom(pasted)}
                disabled={!pasted.trim()}
              >
                <Wand2 aria-hidden />
                Create outline
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="subjectId" value={subjectId} />
            <Field>
              <FieldLabel htmlFor={ids.outline}>Units and topics</FieldLabel>
              <Textarea
                id={ids.outline}
                name="outline"
                value={outline}
                onChange={(event) => setOutline(event.target.value)}
                rows={16}
                spellCheck={false}
                className="max-h-[50vh] font-mono text-xs leading-relaxed"
              />
              <FieldDescription aria-live="polite">
                {preview.ok
                  ? `${preview.units.length} ${preview.units.length === 1 ? "unit" : "units"} · ${topicCount} ${topicCount === 1 ? "topic" : "topics"}`
                  : preview.error}
              </FieldDescription>
            </Field>
            <FormMessage state={state} />
            <DialogFooter className="sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep("source")}
              >
                <ArrowLeft aria-hidden />
                {currentOutline ? "Start again from text" : "Back"}
              </Button>
              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <DialogClose
                  render={<Button type="button" variant="outline" />}
                >
                  Cancel
                </DialogClose>
                <Button type="submit" disabled={!preview.ok || saving}>
                  {saving ? "Saving…" : "Save syllabus"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
