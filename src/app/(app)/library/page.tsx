import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { listSubjects } from "@/lib/data/academic";
import { listResources } from "@/lib/data/resources";
import { withInterruptedFlag } from "@/lib/resources/status";
import { idSchema } from "@/lib/validation/academic";

import { type LibraryItem, LibraryView } from "./library-view";

export const metadata: Metadata = { title: "Library" };

async function LibraryData({ searchParams }: PageProps<"/library">) {
  const { subject } = await searchParams;
  const parsed = idSchema.safeParse(subject);
  const subjectFilter = parsed.success ? parsed.data : null;

  const [resources, subjects] = await Promise.all([
    listResources({ subjectId: subjectFilter ?? undefined }),
    listSubjects(),
  ]);

  // Evaluated per request; the data reads above make this render dynamic.
  const items: LibraryItem[] = withInterruptedFlag(resources);

  return (
    <LibraryView
      items={items}
      subjects={subjects}
      subjectFilter={subjectFilter}
    />
  );
}

function LibrarySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading library">
      <Skeleton className="h-8 w-32" />
      <Skeleton className="mt-2 h-4 w-80" />
      <div className="mt-8 flex flex-col gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-16 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export default function LibraryPage(props: PageProps<"/library">) {
  return (
    <Suspense fallback={<LibrarySkeleton />}>
      <LibraryData {...props} />
    </Suspense>
  );
}
