import { FileText } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import {
  RESOURCE_KIND_LABELS,
  type ResourceKind,
} from "@/lib/validation/resources";

export type ResultPage = {
  pageNumber: number;
  /** The passage, with any highlighting already applied. */
  text: ReactNode;
  /** Why this page matched, e.g. "Similar meaning". */
  reason?: ReactNode;
};

type Props = {
  resourceId: string;
  title: string;
  kind: ResourceKind;
  mimeType: string;
  subjectName: string | null;
  fileName: string;
  /** Extra details after the file name, e.g. "3 matching pages". */
  detail?: string;
  badges?: ReactNode;
  pages: ResultPage[];
};

/** One file in the search results, with links to its matching pages. */
export function ResultCard(props: Props) {
  const pageLabel = props.mimeType === "application/pdf" ? "Page" : "Part";
  return (
    <li className="rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <FileText
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
        <Link
          href={`/library/${props.resourceId}`}
          className="font-medium hover:underline"
        >
          {props.title}
        </Link>
        <Badge variant="secondary">{RESOURCE_KIND_LABELS[props.kind]}</Badge>
        {props.badges}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {props.subjectName ?? "No subject"} · {props.fileName}
        {props.detail && ` · ${props.detail}`}
      </p>
      {props.pages.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {props.pages.map((page) => (
            <li key={page.pageNumber}>
              <Link
                href={`/library/${props.resourceId}#page-${page.pageNumber}`}
                className="group block rounded-lg px-3 py-2 hover:bg-muted"
              >
                <span className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground group-hover:text-foreground">
                  {pageLabel} {page.pageNumber}
                  {page.reason}
                </span>
                <p className="mt-0.5 text-sm leading-relaxed">{page.text}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
