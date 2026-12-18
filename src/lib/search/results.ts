// Pure helpers for turning search_library rows into results the UI can show.

/** Marks the start and end of a matched word in a snippet (see the migration). */
const START = "\u0002";
const STOP = "\u0003";

export type SnippetPart = { text: string; match: boolean };

/** Splits a marked-up snippet into plain and highlighted parts. */
export function parseSnippet(snippet: string): SnippetPart[] {
  const parts: SnippetPart[] = [];
  const push = (text: string, match: boolean) => {
    if (!text) return;
    const last = parts.at(-1);
    if (last && last.match === match) last.text += text;
    else parts.push({ text, match });
  };

  let rest = snippet;
  while (rest) {
    const start = rest.indexOf(START);
    if (start === -1) break;
    const stop = rest.indexOf(STOP, start + 1);
    if (stop === -1) break;
    push(rest.slice(0, start), false);
    push(rest.slice(start + 1, stop), true);
    rest = rest.slice(stop + 1);
  }
  push(rest.replaceAll(START, "").replaceAll(STOP, ""), false);
  return parts;
}

export type SearchRow = {
  resource_id: string;
  page_number: number | null;
  snippet: string | null;
  rank: number;
};

export type PageHit = { pageNumber: number; snippet: SnippetPart[] };

export type GroupedHit = {
  resourceId: string;
  /** The title or file name matched the query. */
  titleMatch: boolean;
  /** Matching pages, best first. */
  pages: PageHit[];
  /** Total matching pages, including any not kept in `pages`. */
  pageCount: number;
  score: number;
};

/**
 * Groups rows by resource, keeps the best `pagesPerResource` pages of each and
 * orders resources by their best match.
 */
export function groupSearchRows(
  rows: SearchRow[],
  pagesPerResource = 3,
): GroupedHit[] {
  const byResource = new Map<string, GroupedHit>();
  const sorted = [...rows].sort((a, b) => b.rank - a.rank);

  for (const row of sorted) {
    let hit = byResource.get(row.resource_id);
    if (!hit) {
      hit = {
        resourceId: row.resource_id,
        titleMatch: false,
        pages: [],
        pageCount: 0,
        score: row.rank,
      };
      byResource.set(row.resource_id, hit);
    }
    if (row.page_number === null) {
      hit.titleMatch = true;
      continue;
    }
    hit.pageCount += 1;
    if (hit.pages.length < pagesPerResource) {
      hit.pages.push({
        pageNumber: row.page_number,
        snippet: parseSnippet(row.snippet ?? ""),
      });
    }
  }

  return [...byResource.values()].sort((a, b) => b.score - a.score);
}
