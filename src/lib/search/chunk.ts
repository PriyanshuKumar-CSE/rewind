// Splits page text into passages small enough for the embedding model.
//
// gte-small reads at most 512 tokens; ~1000 characters of English is roughly
// 250 tokens, leaving room for the title prefix. Passages break at sentence
// ends and repeat the previous sentence so an idea is not cut in half.

export const MAX_CHUNK_CHARS = 1000;
/** Passages with fewer letters or digits than this are noise (page numbers, rules). */
const MIN_CHUNK_SIGNAL = 20;

function signal(text: string): number {
  return text.replace(/[^\p{L}\p{N}]/gu, "").length;
}

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Breaks a long sentence at word boundaries. */
function hardSplit(sentence: string, max: number): string[] {
  const parts: string[] = [];
  let rest = sentence;
  while (rest.length > max) {
    let cut = rest.lastIndexOf(" ", max);
    if (cut <= 0) cut = max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

export function chunkText(text: string, max = MAX_CHUNK_CHARS): string[] {
  const units = sentences(text).flatMap((s) =>
    s.length > max ? hardSplit(s, max) : [s],
  );

  const chunks: string[] = [];
  let current: string[] = [];
  let length = 0;
  let fresh = 0; // sentences in `current` not already in the previous chunk

  const flush = () => {
    if (fresh > 0) chunks.push(current.join(" "));
    const last = current.at(-1);
    // Carry the last sentence over when it is short enough to share.
    current = last && last.length <= max / 3 ? [last] : [];
    length = current.reduce((n, s) => n + s.length + 1, 0);
    fresh = 0;
  };

  for (const unit of units) {
    if (length + unit.length > max && current.length > 0) flush();
    if (length + unit.length > max) {
      current = [];
      length = 0;
    }
    current.push(unit);
    length += unit.length + 1;
    fresh += 1;
  }
  if (fresh > 0) chunks.push(current.join(" "));

  return chunks.filter((chunk) => signal(chunk) >= MIN_CHUNK_SIGNAL);
}

/** The text actually embedded: the title gives a passage its context. */
export function embeddingInput(title: string, chunk: string): string {
  return `${title}: ${chunk}`;
}
