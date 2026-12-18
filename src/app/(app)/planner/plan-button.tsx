"use client";

import { LoaderCircle, RefreshCw, Sparkles } from "lucide-react";

import { useServerAction } from "@/components/use-server-action";
import { Button } from "@/components/ui/button";

import { makePlan } from "./actions";

export function PlanButton({
  hasPlan,
  disabled = false,
  variant = "default",
}: {
  hasPlan: boolean;
  disabled?: boolean;
  variant?: "default" | "outline";
}) {
  const [pending, run] = useServerAction();
  const Icon = pending ? LoaderCircle : hasPlan ? RefreshCw : Sparkles;
  return (
    <Button
      variant={variant}
      disabled={disabled || pending}
      onClick={() => run(makePlan)}
    >
      <Icon
        aria-hidden
        className={
          pending ? "animate-spin motion-reduce:animate-none" : undefined
        }
      />
      {pending ? "Planning…" : hasPlan ? "Update plan" : "Create my plan"}
    </Button>
  );
}
