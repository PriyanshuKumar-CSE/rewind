import { Badge } from "@/components/ui/badge";
import type { ResourceStatus } from "@/lib/data/resources";
import { cn } from "@/lib/utils";

const STATUS: Record<
  ResourceStatus | "interrupted",
  { label: string; className: string; hint: string }
> = {
  uploading: {
    label: "Uploading",
    className: "bg-muted text-muted-foreground",
    hint: "The file is being uploaded.",
  },
  processing: {
    label: "Processing",
    className: "bg-muted text-muted-foreground",
    hint: "Text is being extracted in your browser.",
  },
  ready: {
    label: "Ready",
    className: "bg-success/10 text-success",
    hint: "Text extracted and ready for search.",
  },
  needs_ocr: {
    label: "Scan",
    className: "bg-warning/15 text-foreground",
    hint: "An image or scanned document. Rewind reads its text (OCR) in the background while it's open; until then, or if nothing is readable, it isn't searchable.",
  },
  failed: {
    label: "Failed",
    className: "bg-destructive/10 text-destructive",
    hint: "Something went wrong. See the message for details.",
  },
  interrupted: {
    label: "Interrupted",
    className: "bg-warning/15 text-foreground",
    hint: "Processing stopped before it finished, probably because the tab was closed. You can retry it.",
  },
};

export function StatusBadge({
  status,
  className,
}: {
  status: ResourceStatus | "interrupted";
  className?: string;
}) {
  const { label, className: tone, hint } = STATUS[status];
  return (
    <Badge variant="secondary" title={hint} className={cn(tone, className)}>
      {label}
    </Badge>
  );
}
