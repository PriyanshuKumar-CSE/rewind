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
import type { Subject } from "@/lib/data/academic";
import type { Resource } from "@/lib/data/resources";
import { type FormState, initialFormState } from "@/lib/form-state";
import {
  RESOURCE_KIND_LABELS,
  RESOURCE_KINDS,
} from "@/lib/validation/resources";

import { saveResourceDetails } from "./actions";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resource: Resource;
  subjects: Subject[];
};

export function ResourceDialog({
  open,
  onOpenChange,
  resource,
  subjects,
}: Props) {
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await saveResourceDetails(prev, formData);
      if (result.status === "success") {
        toast.success(result.message);
        onOpenChange(false);
      }
      return result;
    },
    initialFormState,
  );

  const value = (field: "title" | "kind" | "subjectId") =>
    state.values?.[field] ??
    (field === "subjectId" ? (resource.subjectId ?? "") : resource[field]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit details</DialogTitle>
          <DialogDescription className="truncate">
            {resource.fileName}
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} noValidate className="flex flex-col gap-5">
          <input type="hidden" name="id" value={resource.id} />
          {state.status === "error" && <FormMessage state={state} />}
          <FieldGroup>
            <Field data-invalid={Boolean(state.fieldErrors?.title)}>
              <FieldLabel htmlFor="resource-title">Title</FieldLabel>
              <Input
                id="resource-title"
                name="title"
                required
                maxLength={200}
                defaultValue={value("title")}
                aria-invalid={Boolean(state.fieldErrors?.title)}
                autoFocus
              />
              <FieldError errors={fieldErrors(state, "title")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="resource-subject">Subject</FieldLabel>
                <NativeSelect
                  id="resource-subject"
                  name="subjectId"
                  defaultValue={value("subjectId")}
                >
                  <option value="">No subject</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </NativeSelect>
                <FieldError errors={fieldErrors(state, "subjectId")} />
              </Field>
              <Field>
                <FieldLabel htmlFor="resource-kind">Type</FieldLabel>
                <NativeSelect
                  id="resource-kind"
                  name="kind"
                  defaultValue={value("kind")}
                >
                  {RESOURCE_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {RESOURCE_KIND_LABELS[kind]}
                    </option>
                  ))}
                </NativeSelect>
                <FieldError errors={fieldErrors(state, "kind")} />
              </Field>
            </div>
          </FieldGroup>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              Cancel
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
