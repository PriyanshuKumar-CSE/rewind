import type { Metadata } from "next";

import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">
        Create your account
      </h1>
      <p className="mt-1.5 mb-6 text-sm text-muted-foreground">
        Your files and notes stay private to your account.
      </p>
      <AuthForm mode="signup" />
    </>
  );
}
