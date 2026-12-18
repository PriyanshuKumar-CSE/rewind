"use server";

import { deleteResource, updateResourceDetails } from "@/lib/data/resources";
import {
  errorState,
  type FormState,
  readFields,
  validationError,
} from "@/lib/form-state";
import { runMutation } from "@/lib/run-mutation";
import { idSchema } from "@/lib/validation/academic";
import { resourceDetailsSchema } from "@/lib/validation/resources";

export async function saveResourceDetails(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return errorState("This resource no longer exists.");
  const values = readFields(formData, ["title", "kind", "subjectId"]);
  const parsed = resourceDetailsSchema.safeParse(values);
  if (!parsed.success) return validationError(parsed.error, values);
  return runMutation(
    () => updateResourceDetails(id.data, parsed.data),
    "Details saved.",
    values,
  );
}

export async function removeResource(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return errorState("This resource no longer exists.");
  return runMutation(() => deleteResource(id.data), "Resource deleted.");
}
