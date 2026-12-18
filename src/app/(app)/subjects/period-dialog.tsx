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
import type { Period } from "@/lib/data/academic";
import { type FormState, initialFormState } from "@/lib/form-state";

import { savePeriod } from "./actions";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present when editing; absent when creating. */
  period?: Period;
};

export function PeriodDialog({ open, onOpenChange, period }: Props) {
  const editing = Boolean(period);
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await savePeriod(prev, formData);
      if (result.status === "success") {
        toast.success(result.message);
        onOpenChange(false);
      }
      return result;
    },
    initialFormState,
  );

  const value = (field: "name" | "startsOn" | "endsOn") =>
    state.values?.[field] ?? period?.[field] ?? "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit semester" : "New semester"}
          </DialogTitle>
          <DialogDescription>
            Group subjects by semester. Dates are optional and help with
            planning later.
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} noValidate className="flex flex-col gap-5">
          {period && <input type="hidden" name="id" value={period.id} />}
          {state.status === "error" && <FormMessage state={state} />}
          <FieldGroup>
            <Field data-invalid={Boolean(state.fieldErrors?.name)}>
              <FieldLabel htmlFor="period-name">Name</FieldLabel>
              <Input
                id="period-name"
                name="name"
                required
                maxLength={80}
                defaultValue={value("name")}
                placeholder="Semester 5"
                aria-invalid={Boolean(state.fieldErrors?.name)}
                autoFocus
              />
              <FieldError errors={fieldErrors(state, "name")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(state.fieldErrors?.startsOn)}>
                <FieldLabel htmlFor="period-start">
                  Starts{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </FieldLabel>
                <Input
                  id="period-start"
                  name="startsOn"
                  type="date"
                  defaultValue={value("startsOn")}
                  aria-invalid={Boolean(state.fieldErrors?.startsOn)}
                />
                <FieldError errors={fieldErrors(state, "startsOn")} />
              </Field>
              <Field data-invalid={Boolean(state.fieldErrors?.endsOn)}>
                <FieldLabel htmlFor="period-end">
                  Ends{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </FieldLabel>
                <Input
                  id="period-end"
                  name="endsOn"
                  type="date"
                  defaultValue={value("endsOn")}
                  aria-invalid={Boolean(state.fieldErrors?.endsOn)}
                />
                <FieldError errors={fieldErrors(state, "endsOn")} />
              </Field>
            </div>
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
                  : "Create semester"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
