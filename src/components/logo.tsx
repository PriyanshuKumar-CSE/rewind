import { cn } from "@/lib/utils";

/** Rewind's mark: a rewind glyph on an ink-blue tile. Decorative. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("size-6 shrink-0", className)}
    >
      <rect width="24" height="24" rx="6.5" className="fill-primary" />
      <path
        d="M11.6 7.6 6.4 12l5.2 4.4zM17.8 7.6 12.6 12l5.2 4.4z"
        className="fill-primary-foreground"
      />
    </svg>
  );
}

/** The mark with the "Rewind" wordmark. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-semibold tracking-tight",
        className,
      )}
    >
      <LogoMark />
      Rewind
    </span>
  );
}
