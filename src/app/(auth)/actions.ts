"use server";

import { redirect } from "next/navigation";

import {
  errorState,
  type FormState,
  readFields,
  validationError,
} from "@/lib/form-state";
import { HOME_PATH, safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";
import { credentialsSchema } from "@/lib/validation/auth";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials: "That email and password don't match an account.",
  user_already_exists:
    "An account with this email already exists. Sign in instead.",
  email_exists: "An account with this email already exists. Sign in instead.",
  weak_password: "Choose a stronger password.",
  email_not_confirmed: "Confirm your email address before signing in.",
  over_request_rate_limit: "Too many attempts. Wait a minute and try again.",
  signup_disabled: "New sign-ups are currently closed.",
};

function authErrorMessage(code: string | undefined): string {
  return (
    (code && AUTH_ERROR_MESSAGES[code]) ??
    "Something went wrong on our side. Please try again."
  );
}

export async function signIn(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const fields = readFields(formData, ["email", "password"]);
  const keep = { email: fields.email };
  const parsed = credentialsSchema.safeParse(fields);
  if (!parsed.success) return validationError(parsed.error, keep);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return errorState(authErrorMessage(error.code), keep);

  redirect(safeNext(formData.get("next")));
}

export async function signUp(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const fields = readFields(formData, ["email", "password"]);
  const keep = { email: fields.email };
  const parsed = credentialsSchema.safeParse(fields);
  if (!parsed.success) return validationError(parsed.error, keep);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp(parsed.data);
  if (error) return errorState(authErrorMessage(error.code), keep);

  // When email confirmation is enabled, sign-up returns no session.
  if (!data.session) {
    return {
      status: "success",
      message: "Check your inbox to confirm your email, then sign in.",
      submittedAt: Date.now(),
    };
  }
  redirect(HOME_PATH);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
