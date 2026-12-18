"use client";

import { PencilLine } from "lucide-react";
import { useActionState, useId, useState } from "react";
import { toast } from "sonner";

import { FormMessage } from "@/components/form-message";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ResourcePage } from "@/lib/data/resources";
import { type FormState, initialFormState } from "@/lib/form-state";
import { runIndexing } from "@/lib/search/background-index";

import { correctPage } from "./actions";

type Props = {
  resourceId: string;
  page: ResourcePage;
  /** "Page" for PDFs, "Part" for text files. */
  pageLabel: string;
};

/** One page of extracted text, which the student can correct. */
export function PageText({ resourceId, page, pageLabel }: Props) {
  const [editing, setEditing] = useState(false);
  const textId = useId();
  const name = `${pageLabel} ${page.pageNumber}`;

  const [state, formAction, saving] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await correctPage(prev, formData);
      if (result.status === "success") {
        toast.success(result.message);
        setEditing(false);
        void runIndexing();
      }
      return result;
    },
    initialFormState,
  );

  return (
    <li
      id={`page-${page.pageNumber}`}
      className="scroll-mt-20 rounded-xl border bg-card p-5 target:border-primary target:ring-3 target:ring-primary/20"
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {name}
          {page.edited && (
            <Badge variant="secondary" className="normal-case tracking-normal">
              Corrected
            </Badge>
          )}
        </h3>
        {!editing && (
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setEditing(true)}
            aria-label={`Correct the text of ${name.toLowerCase()}`}
          >
            <PencilLine aria-hidden />
            Correct text
          </Button>
        )}
      </div>

      {editing ? (
        <form action={formAction} className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="resourceId" value={resourceId} />
          <input type="hidden" name="pageNumber" value={page.pageNumber} />
          <label htmlFor={textId} className="sr-only">
            Text of {name.toLowerCase()}
          </label>
          <Textarea
            id={textId}
            name="content"
            defaultValue={state.values?.content ?? page.content}
            rows={12}
            autoFocus
            className="max-h-[70vh] text-sm leading-relaxed"
          />
          <FormMessage state={state} />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditing(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save correction"}
            </Button>
          </div>
        </form>
      ) : (
        <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap">
          {page.content}
        </p>
      )}
    </li>
  );
}
