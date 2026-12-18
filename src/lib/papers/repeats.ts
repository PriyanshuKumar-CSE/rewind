// Decides when two questions from different papers are worth suggesting as
// the same question asked again. Embeddings alone over-match within a topic
// ("Explain BCNF" vs "Explain 3NF" score 0.91), so a pair must also share
// its content words unless the meaning is near-identical. Suggestions are
// shown to the student, never merged or counted.

/** Calibrated against reworded and same-topic question pairs. */
export const REPEAT_MIN_SIMILARITY = 0.88;
export const REPEAT_SURE_SIMILARITY = 0.95;
export const REPEAT_MIN_OVERLAP = 0.3;

const STOPWORDS = new Set(
  (
    "a an the and or of to in on for with by from at as is are was were be been " +
    "it its this that these those into than then there their what which who whom " +
    "how why when where any all each both its your you can may might will would " +
    "should do does did not no yes also between about using use used give given " +
    // Verbs that ask rather than name the subject.
    "explain discuss describe define definition write state list brief briefly " +
    "detail detailed illustrate example examples suitable neat diagram short note " +
    "notes compare contrast differentiate distinguish elaborate outline mention " +
    "justify answer show prove derive draw marks various different"
  ).split(" "),
);

function normaliseWord(word: string): string {
  // Plural and possessive endings: "keys" and "key's" match "key".
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (word.length > 3 && /[^s]s$/.test(word)) return word.slice(0, -1);
  return word;
}

export function contentWords(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 1 && !STOPWORDS.has(word))
    .map(normaliseWord);
  return new Set(words);
}

/** Jaccard overlap of the two questions' content words, 0 to 1. */
export function wordOverlap(a: string, b: string): number {
  const wordsA = contentWords(a);
  const wordsB = contentWords(b);
  if (wordsA.size === 0 || wordsB.size === 0) return 0;
  let shared = 0;
  for (const word of wordsA) if (wordsB.has(word)) shared++;
  return shared / (wordsA.size + wordsB.size - shared);
}

export function isLikelyRepeat(
  similarity: number,
  a: string,
  b: string,
): boolean {
  if (similarity >= REPEAT_SURE_SIMILARITY) return true;
  return (
    similarity >= REPEAT_MIN_SIMILARITY &&
    wordOverlap(a, b) >= REPEAT_MIN_OVERLAP
  );
}
