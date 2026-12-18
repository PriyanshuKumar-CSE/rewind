// Browser-side semantic indexing (ADR 0003): a resource's extracted pages are
// split into passages, embedded in a web worker and saved under the owner's
// RLS. A resource is indexed once its embedding_model matches MODEL_VERSION.
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

import { chunkText, embeddingInput } from "./chunk";
import { embedTexts, toPgVector } from "./embedder";
import { MODEL_VERSION } from "./embedding-model";

type Client = SupabaseClient<Database>;

/** Passages embedded and saved per round trip. */
const BATCH = 16;

export type IndexTarget = { id: string; title: string };

/** Ready resources whose passages are missing or from an older model. */
export async function listUnindexed(supabase: Client): Promise<IndexTarget[]> {
  const { data, error } = await supabase
    .from("resources")
    .select("id, title")
    .eq("status", "ready")
    .is("archived_at", null)
    .or(`embedding_model.is.null,embedding_model.neq.${MODEL_VERSION}`)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) throw new Error("Could not check which files need indexing.");
  return data;
}

export async function indexResource(
  supabase: Client,
  resource: IndexTarget,
): Promise<void> {
  const { data: pages, error } = await supabase
    .from("resource_pages")
    .select("page_number, content")
    .eq("resource_id", resource.id)
    .order("page_number");
  if (error) throw new Error("Could not read the extracted text.");

  const passages = pages.flatMap((page) =>
    chunkText(page.content).map((content, chunkIndex) => ({
      page_number: page.page_number,
      chunk_index: chunkIndex,
      content,
    })),
  );

  const cleared = await supabase
    .from("resource_chunks")
    .delete()
    .eq("resource_id", resource.id);
  if (cleared.error) throw new Error("Could not replace the old index.");

  for (let start = 0; start < passages.length; start += BATCH) {
    const batch = passages.slice(start, start + BATCH);
    const vectors = await embedTexts(
      batch.map((p) => embeddingInput(resource.title, p.content)),
    );
    const saved = await supabase.from("resource_chunks").insert(
      batch.map((passage, i) => ({
        resource_id: resource.id,
        ...passage,
        embedding: toPgVector(vectors[i]),
      })),
    );
    if (saved.error) throw new Error("Could not save the search index.");
  }

  const marked = await supabase
    .from("resources")
    .update({ embedding_model: MODEL_VERSION })
    .eq("id", resource.id);
  if (marked.error) throw new Error("Could not finish indexing.");
}
