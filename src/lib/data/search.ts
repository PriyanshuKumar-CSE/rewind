import "server-only";

import { requireUser } from "@/lib/auth";
import { type DbError, fail as failIn } from "@/lib/data/errors";
import { groupSearchRows, type GroupedHit } from "@/lib/search/results";
import { createClient } from "@/lib/supabase/server";
import type { SearchInput } from "@/lib/validation/search";
import type { ResourceKind } from "@/lib/validation/resources";

export type SearchHit = GroupedHit & {
  title: string;
  fileName: string;
  kind: ResourceKind;
  mimeType: string;
  subjectId: string | null;
};

function fail(message: string, error: DbError): never {
  failIn("search", message, error);
}

/**
 * Keyword search over the signed-in user's library. Matching is done by the
 * search_library database function, which runs under the user's own RLS.
 */
export async function searchLibrary(input: SearchInput): Promise<SearchHit[]> {
  if (!input.query) return [];
  const user = await requireUser();
  const supabase = await createClient();

  const { data: rows, error } = await supabase.rpc("search_library", {
    search_query: input.query,
    subject_filter: input.subjectId ?? undefined,
    kind_filter: input.kind ?? undefined,
  });
  if (error) fail("Search failed. Try again.", error);

  const groups = groupSearchRows(rows ?? []);
  if (groups.length === 0) return [];

  const { data: resources, error: resourcesError } = await supabase
    .from("resources")
    .select("id, title, file_name, kind, mime_type, subject_id")
    .eq("owner_id", user.id)
    .in(
      "id",
      groups.map((group) => group.resourceId),
    );
  if (resourcesError) fail("Search failed. Try again.", resourcesError);

  const byId = new Map(resources.map((row) => [row.id, row]));
  return groups.flatMap((group) => {
    const row = byId.get(group.resourceId);
    if (!row) return [];
    return [
      {
        ...group,
        title: row.title,
        fileName: row.file_name,
        kind: row.kind as ResourceKind,
        mimeType: row.mime_type,
        subjectId: row.subject_id,
      },
    ];
  });
}
