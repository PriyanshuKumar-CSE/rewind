# ADR 0003 — Search: Postgres full-text plus in-browser embeddings

- **Status:** Accepted
- **Date:** 2026-12-19

## Context

Students need to find a page they remember, either by its words ("lossless
decomposition") or by a description ("splitting a table without losing
data"). The budget is zero (ADR 0001), so there is no paid embedding API and
no always-on server with a model.

## Decision

Two independent signals, shown separately so it is always clear why a
result appears:

1. **Keyword search** in Postgres. `resource_pages.search_vector` and
   `resources.search_vector` are generated `tsvector` columns (English
   stemming; titles and file names weighted higher) with GIN indexes. The
   `search_library` function ranks matches and returns highlighted snippets.
   It is rendered on the server and works without JavaScript.
2. **Search by meaning** with embeddings computed in the browser.
   - Model: `Supabase/gte-small`, 8-bit (~34 MB, 384 dimensions), run with
     transformers.js in a web worker. It is downloaded from the Hugging Face
     CDN on first use and cached by the browser.
   - Indexing: page text is split into ~1000-character passages at sentence
     boundaries, overlapping by one sentence. Each passage is embedded with
     its resource title as a prefix and stored in `resource_chunks`
     (pgvector). `resources.embedding_model` records the model version;
     ready resources without a matching version are indexed in the
     background whenever the student has the app open.
   - Querying: the query is embedded in the browser and `match_chunks`
     returns passages with cosine similarity ≥ 0.82, best first.

The search page shows keyword results first, then "Related by meaning" for
pages the keywords did not already show.

## Calibration

On a sample of course passages, related query/passage pairs scored
0.83–0.89 and unrelated pairs 0.70–0.81 (an off-topic query topped out at
0.72). The cut-off is 0.82, and matches of 0.87 or more are labelled "Close in
meaning". Both live in `src/lib/search/embedding-model.ts`. An unrelated
query returns nothing instead of the least-bad matches.

## Consequences

- No server cost. The first search or index on a device downloads the model
  once, and the student's device does the work.
- Files are searchable by meaning only after the app has been open long enough
  to index them (seconds per file). A status pill shows progress.
- `match_chunks` scans the caller's own passages exactly (no ANN index).
  That is fast for one student's library and never loses results to an index
  that is filtered by owner afterwards. Add an HNSW index if libraries grow
  to hundreds of thousands of passages.
- Changing the model means bumping `MODEL_VERSION`. Every resource then
  re-indexes itself in the background.
- Results are not fused into one ranked list. If one blended list is wanted
  later, reciprocal rank fusion of the two lists is the natural next step.

## Addendum: syllabus topic coverage (2026-12-19)

Syllabus topics are embedded with the same model, using their unit title
for context ("Unit 3: Normalization: BCNF"). A fixed similarity cut-off
works poorly for short topic titles: on a sample syllabus, correct
topic/passage pairs scored 0.81–0.91, but loosely related wrong pairs
reached 0.85. So `syllabus_coverage` makes topics compete: each passage of
the subject's files is assigned to the topic it matches best, plus any
topic within 0.02 of that best match, with a floor of 0.80. On the sample,
every passage went to the right topic, and topics without material
("RAID levels") correctly showed none. Only files assigned to the subject
count towards its coverage.

## Addendum: past-paper questions (2026-12-19)

Questions are drafted from a past paper's extracted text by a deterministic
parser (`src/lib/papers/extract.ts`): numbering such as "1.", "Q.1" and
"11. (a) (i)", "Part A"/"Section B" headings, and marks such as "(13)",
"[10]" or "5M". The exam year and session are read only when stated plainly
(for example "NOVEMBER/DECEMBER 2023"); a regulation year is not an exam
year, and conflicting years leave it empty. Nothing is saved until the
student reviews the draft, and analytics use only saved questions.

Questions are embedded as plain text and matched to topics the same way
passages are: best topic plus any within 0.02, with a floor of 0.80. A
student's own choice of topic replaces the automatic match.

Repeated questions are only suggested. Embeddings alone over-match within a
topic ("Explain BCNF" vs "Explain 3NF" scored 0.915, while a genuine
rewording scored 0.83). So a pair is suggested when the two are at least
0.88 similar and share at least 30% of their content words (question verbs
such as "explain" removed), or when they are 0.95 similar. Suggestions are
never merged and never change any count.

The study priority is 50% how often a topic was asked (share of reviewed
papers), 30% whether it was asked in the latest three dated papers, and 20%
its known marks relative to the most-examined topic. A factor that can't be
measured (no dated papers, no marks) is left out and the weights are
rescaled. The priority is withheld until three papers have been reviewed,
and it is described as a summary of past papers, never as a prediction.
