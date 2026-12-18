"use client";

import { useActionState } from "react";
import { toast } from "sonner";

import { fieldErrors, FormMessage } from "@/components/form-message";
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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { Period, Subject } from "@/lib/data/academic";
import { type FormState, initialFormState } from "@/lib/form-state";

import { saveSubject } from "./actions";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  periods: Period[];
  /** Present when editing; absent when creating. */
  subject?: Subject;
  /** Preselected semester when creating from a semester group. */
  defaultPeriodId?: string | null;
};

export function SubjectDialog({
  open,
  onOpenChange,
  periods,
  subject,
  defaultPeriodId,
}: Props) {
  const editing = Boolean(subject);
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await saveSubject(prev, formData);
      if (result.status === "success") {
        toast.success(result.message);
        onOpenChange(false);
      }
      return result;
    },
    initialFormState,
  );

  const value = (field: "name" | "code" | "description" | "periodId") =>
    state.values?.[field] ??
    (field === "periodId"
      ? (subject?.periodId ?? defaultPeriodId ?? "")
      : (subject?.[field] ?? ""));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit subject" : "New subject"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Update the subject’s details."
              : "Add a subject you’re studying. You can attach notes and papers to it later."}
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} noValidate className="flex flex-col gap-5">
          {subject && <input type="hidden" name="id" value={subject.id} />}
          {state.status === "error" && <FormMessage state={state} />}
          <FieldGroup>
            <Field data-invalid={Boolean(state.fieldErrors?.name)}>
              <FieldLabel htmlFor="subject-name">Name</FieldLabel>
              <Input
                id="subject-name"
                name="name"
                required
                maxLength={120}
                defaultValue={value("name")}
                placeholder="Database Systems"
                aria-invalid={Boolean(state.fieldErrors?.name)}
                autoFocus
              />
              <FieldError errors={fieldErrors(state, "name")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(state.fieldErrors?.code)}>
                <FieldLabel htmlFor="subject-code">
                  Code{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </FieldLabel>
                <Input
                  id="subject-code"
                  name="code"
                  maxLength={30}
                  defaultValue={value("code")}
                  placeholder="CS301"
                  aria-invalid={Boolean(state.fieldErrors?.code)}
                />
                <FieldError errors={fieldErrors(state, "code")} />
              </Field>
              <Field data-invalid={Boolean(state.fieldErrors?.periodId)}>
                <FieldLabel htmlFor="subject-period">Semester</FieldLabel>
                <NativeSelect
                  id="subject-period"
                  name="periodId"
                  defaultValue={value("periodId")}
                  aria-invalid={Boolean(state.fieldErrors?.periodId)}
                >
                  <option value="">No semester</option>
                  {periods.map((period) => (
                    <option key={period.id} value={period.id}>
                      {period.name}
                    </option>
                  ))}
                </NativeSelect>
                <FieldError errors={fieldErrors(state, "periodId")} />
              </Field>
            </div>
            <Field data-invalid={Boolean(state.fieldErrors?.description)}>
              <FieldLabel htmlFor="subject-description">
                Description{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </FieldLabel>
              <Textarea
                id="subject-description"
                name="description"
                maxLength={2000}
                rows={3}
                defaultValue={value("description")}
                aria-invalid={Boolean(state.fieldErrors?.description)}
              />
              <FieldError errors={fieldErrors(state, "description")} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending
                ? "Saving…"
                : editing
                  ? "Save changes"
                  : "Create subject"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
