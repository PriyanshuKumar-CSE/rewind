"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";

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
  const [showPassword, setShowPassword] = useState(false);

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
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={copy.passwordAutocomplete}
              required
              minLength={8}
              className="pr-10"
              aria-invalid={Boolean(state.fieldErrors?.password)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {showPassword ? (
                <EyeOff aria-hidden className="size-4" />
              ) : (
                <Eye aria-hidden className="size-4" />
              )}
            </button>
          </div>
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
          className="font-medium text-foreground transition-colors hover:text-primary"
        >
          {copy.switchLink}
        </Link>
      </p>
    </form>
  );
}
