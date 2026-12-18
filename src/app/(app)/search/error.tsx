"use client";

import { Button } from "@/components/ui/button";

export default function SearchError({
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
      <h1 className="font-medium">Search isn’t working right now</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        This is usually a temporary connection problem. Your files are safe.
      </p>
      <Button className="mt-4" variant="outline" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
