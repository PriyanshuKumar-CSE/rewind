"use client";

import { Button } from "@/components/ui/button";

/** The body of a route's error boundary: what failed, and a retry. */
export function LoadError({
  title,
  retry,
}: {
  title: string;
  retry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/5 p-6"
    >
      <h1 className="font-medium">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        This is usually a temporary connection problem. Your data is safe.
      </p>
      <Button className="mt-4" variant="outline" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
