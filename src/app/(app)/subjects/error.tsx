"use client";

import { Button } from "@/components/ui/button";

export default function SubjectsError({
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/5 p-6"
    >
      <h1 className="font-medium">We couldn’t load your subjects</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        This is usually a temporary connection problem. Your data is safe.
      </p>
      <Button className="mt-4" variant="outline" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
