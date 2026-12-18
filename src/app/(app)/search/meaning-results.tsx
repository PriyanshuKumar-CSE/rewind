"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Badge } from "@/components/ui/badge";
import {
  getIndexState,
  getServerIndexState,
  subscribeIndexState,
} from "@/lib/search/background-index";
import { embedTexts, toPgVector } from "@/lib/search/embedder";
import { MIN_SIMILARITY } from "@/lib/search/embedding-model";
import { groupMeaningMatches, type MeaningHit } from "@/lib/search/meaning";
import { createClient } from "@/lib/supabase/client";
import type { ResourceKind } from "@/lib/validation/resources";
import type { SearchInput } from "@/lib/validation/search";

import { ResultCard } from "./result-card";

type ResourceInfo = {
  id: string;
  title: string;
  kind: ResourceKind;
  file_name: string;
  mime_type: string;
  subject_id: string | null;
};

type Found = { hits: MeaningHit[]; resources: Map<string, ResourceInfo> };

type State =
  | { status: "loading"; key: string }
  | { status: "done"; key: string; found: Found }
  | { status: "error"; key: string };

type Props = {
  input: SearchInput;
  /** Pages already shown as keyword matches ("resourceId:page"). */
  shownPages: string[];
  subjectNames: Record<string, string>;
  hasKeywordHits: boolean;
};

async function findByMeaning(
  input: SearchInput,
  shownPages: string[],
): Promise<Found> {
  const [vector] = await embedTexts([input.query]);
  const supabase = createClient();
  const { data, error } = await supabase.rpc("match_chunks", {
    query_embedding: toPgVector(vector),
    subject_filter: input.subjectId ?? undefined,
    kind_filter: input.kind ?? undefined,
    min_similarity: MIN_SIMILARITY,
    match_count: 60,
  });
  if (error) throw new Error(error.message);

  const hits = groupMeaningMatches(data, { exclude: new Set(shownPages) });
  if (hits.length === 0) return { hits, resources: new Map() };

  const details = await supabase
    .from("resources")
    .select("id, title, kind, file_name, mime_type, subject_id")
    .in(
      "id",
      hits.map((hit) => hit.resourceId),
    );
  if (details.error) throw new Error(details.error.message);
  return {
    hits,
    resources: new Map(
      details.data.map((row) => [row.id, row as ResourceInfo]),
    ),
  };
}

/**
 * Pages whose meaning is close to the query, even without the same words.
 * The query is embedded in the browser, so this loads after keyword results.
 */
export function MeaningResults({
  input,
  shownPages,
  subjectNames,
  hasKeywordHits,
}: Props) {
  const key = `${input.query}|${input.subjectId}|${input.kind}`;
  const [state, setState] = useState<State>({ status: "loading", key });
  const indexState = useSyncExternalStore(
    subscribeIndexState,
    getIndexState,
    getServerIndexState,
  );
  const shownKey = shownPages.join(",");

  useEffect(() => {
    if (!input.query) return;
    let cancelled = false;
    findByMeaning(input, shownKey ? shownKey.split(",") : [])
      .then((found) => {
        if (!cancelled) setState({ status: "done", key, found });
      })
      .catch((error: unknown) => {
        console.error("[search by meaning]", error);
        if (!cancelled) setState({ status: "error", key });
      });
    return () => {
      cancelled = true;
    };
    // `input` is fully described by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, shownKey]);

  if (!input.query) return null;
  const current: State = state.key === key ? state : { status: "loading", key };
  const stillIndexing = indexState.status === "working";

  return (
    <section aria-labelledby="meaning-heading" className="mt-10">
      <h2 id="meaning-heading" className="text-sm font-medium">
        {hasKeywordHits ? "Also related by meaning" : "Related by meaning"}
      </h2>
      <div aria-live="polite">
        {current.status === "loading" ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle
              aria-hidden
              className="size-4 animate-spin motion-reduce:animate-none"
            />
            Looking for pages with a similar meaning…
          </p>
        ) : current.status === "error" ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Search by meaning isn&apos;t available right now. Keyword results
            above still work.
          </p>
        ) : current.found.hits.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {hasKeywordHits
              ? "No other pages are close in meaning."
              : "Nothing close in meaning either. Try describing it differently."}
          </p>
        ) : (
          <ol className="mt-3 flex flex-col gap-3">
            {current.found.hits.map((hit) => {
              const resource = current.found.resources.get(hit.resourceId);
              if (!resource) return null;
              return (
                <ResultCard
                  key={hit.resourceId}
                  resourceId={resource.id}
                  title={resource.title}
                  kind={resource.kind}
                  mimeType={resource.mime_type}
                  fileName={resource.file_name}
                  subjectName={
                    (resource.subject_id &&
                      subjectNames[resource.subject_id]) ||
                    null
                  }
                  pages={hit.pages.map((page) => ({
                    pageNumber: page.pageNumber,
                    text: page.excerpt,
                    reason: (
                      <Badge
                        variant={
                          page.strength === "strong" ? "secondary" : "outline"
                        }
                        title={`Similarity ${Math.round(page.similarity * 100)}%`}
                      >
                        {page.strength === "strong"
                          ? "Close in meaning"
                          : "Possibly related"}
                      </Badge>
                    ),
                  }))}
                />
              );
            })}
          </ol>
        )}
      </div>
      {stillIndexing && (
        <p className="mt-3 text-xs text-muted-foreground">
          Some files are still being indexed, so they may be missing here.
        </p>
      )}
    </section>
  );
}
