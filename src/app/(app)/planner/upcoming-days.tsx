"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

/** The coming days of the plan; days past the first week open on request. */
export function UpcomingDays({
  hidden,
  children,
}: {
  hidden: number;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div
      data-expanded={expanded || undefined}
      className="flex flex-col gap-6 [&:not([data-expanded])>[data-extra]]:hidden"
    >
      {children}
      {hidden > 0 && !expanded && (
        <Button
          variant="outline"
          className="self-center"
          onClick={() => setExpanded(true)}
        >
          <ChevronDown aria-hidden />
          Show {hidden} more {hidden === 1 ? "day" : "days"}
        </Button>
      )}
    </div>
  );
}
