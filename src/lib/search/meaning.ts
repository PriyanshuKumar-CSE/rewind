// Pure helpers for "related by meaning" results from match_chunks.
import { STRONG_SIMILARITY } from "./embedding-model";

export type ChunkMatch = {
  resource_id: string;
  page_number: number;
  content: string;
  similarity: number;
};

export type MeaningPage = {
  pageNumber: number;
  excerpt: string;
  similarity: number;
  strength: "strong" | "possible";
};

export type MeaningHit = {
  resourceId: string;
  pages: MeaningPage[];
  similarity: number;
};

export const pageKey = (resourceId: string, pageNumber: number) =>
  `${resourceId}:${pageNumber}`;

/** Shortens text at a word boundary. */
export function excerpt(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.lastIndexOf(" ", max - 1);
  return `${clean.slice(0, cut > max / 2 ? cut : max - 1).trimEnd()}…`;
}

/**
 * Keeps the best passage per page, drops pages already shown as keyword
 * matches, and groups pages by resource, best resource first.
 */
export function groupMeaningMatches(
  matches: ChunkMatch[],
  options: {
    exclude?: ReadonlySet<string>;
    pagesPerResource?: number;
    maxResources?: number;
  } = {},
): MeaningHit[] {
  const { exclude, pagesPerResource = 3, maxResources = 10 } = options;
  const bestPerPage = new Map<string, ChunkMatch>();
  for (const match of matches) {
    const key = pageKey(match.resource_id, match.page_number);
    if (exclude?.has(key)) continue;
    const best = bestPerPage.get(key);
    if (!best || match.similarity > best.similarity)
      bestPerPage.set(key, match);
  }

  const byResource = new Map<string, MeaningHit>();
  const ranked = [...bestPerPage.values()].sort(
    (a, b) => b.similarity - a.similarity,
  );
  for (const match of ranked) {
    let hit = byResource.get(match.resource_id);
    if (!hit) {
      hit = { resourceId: match.resource_id, pages: [], similarity: 0 };
      byResource.set(match.resource_id, hit);
    }
    hit.similarity = Math.max(hit.similarity, match.similarity);
    if (hit.pages.length < pagesPerResource) {
      hit.pages.push({
        pageNumber: match.page_number,
        excerpt: excerpt(match.content),
        similarity: match.similarity,
        strength: match.similarity >= STRONG_SIMILARITY ? "strong" : "possible",
      });
    }
  }

  return [...byResource.values()]
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, maxResources);
}
