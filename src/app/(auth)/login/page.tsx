import type { Metadata } from "next";

import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mt-6 text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-1.5 mb-6 text-sm text-muted-foreground">
        Welcome back. Pick up where you left off.
      </p>
      <AuthForm mode="login" />
    </>
  );
}
