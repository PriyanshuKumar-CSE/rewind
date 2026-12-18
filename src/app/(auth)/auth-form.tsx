"use client";

import Link from "next/link";
import { useActionState } from "react";

import { fieldErrors, FormMessage } from "@/components/form-message";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { initialFormState } from "@/lib/form-state";

import { signIn, signUp } from "./actions";

type Mode = "login" | "signup";

const COPY = {
  login: {
    action: signIn,
    submit: "Sign in",
    pending: "Signing in…",
    switchText: "New to Rewind?",
    switchLink: "Create an account",
    switchHref: "/signup",
    passwordAutocomplete: "current-password",
  },
  signup: {
    action: signUp,
    submit: "Create account",
    pending: "Creating account…",
    switchText: "Already have an account?",
    switchLink: "Sign in",
    switchHref: "/login",
    passwordAutocomplete: "new-password",
  },
} as const;

export function AuthForm({ mode }: { mode: Mode }) {
  const copy = COPY[mode];
  const [state, formAction, pending] = useActionState(
    copy.action,
    initialFormState,
  );

  return (
    <form
      action={formAction}
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        // Return to the page that asked for sign-in (?next=…).
        const next = event.currentTarget.elements.namedItem("next");
        if (next instanceof HTMLInputElement) {
          next.value =
            new URLSearchParams(window.location.search).get("next") ?? "";
        }
      }}
    >
      <input type="hidden" name="next" defaultValue="" />
      <FormMessage state={state} />
      <FieldGroup>
        <Field data-invalid={Boolean(state.fieldErrors?.email)}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={state.values?.email}
            required
            aria-invalid={Boolean(state.fieldErrors?.email)}
          />
          <FieldError errors={fieldErrors(state, "email")} />
        </Field>
        <Field data-invalid={Boolean(state.fieldErrors?.password)}>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={copy.passwordAutocomplete}
            required
            minLength={8}
            aria-invalid={Boolean(state.fieldErrors?.password)}
          />
          {mode === "signup" && (
            <FieldDescription>At least 8 characters.</FieldDescription>
          )}
          <FieldError errors={fieldErrors(state, "password")} />
        </Field>
      </FieldGroup>
      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? copy.pending : copy.submit}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {copy.switchText}{" "}
        <Link
          href={copy.switchHref}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {copy.switchLink}
        </Link>
      </p>
    </form>
  );
}
