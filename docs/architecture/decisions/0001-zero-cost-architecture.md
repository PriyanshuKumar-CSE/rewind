# ADR 0001 — Zero-cost architecture: Next.js on Vercel, Supabase, in-browser processing

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Rewind is being built for a hackathon with **no budget**. Every service must
run on a free tier. The product still has to:

- keep each student's files private and isolated;
- extract text from PDFs (and later OCR images/scans);
- compute sentence embeddings for semantic search and question similarity;
- work without any paid or external LLM;
- deploy the frontend to Vercel.

Vercel functions are not a good place for long-running parsing, OCR or
model inference, and free always-on servers for a Python worker are scarce:
the free tiers that exist sleep when idle and take a long time to wake.

## Options considered

### A. TypeScript-first: Next.js on Vercel, Supabase, processing in the browser

- Next.js (App Router) on Vercel Hobby.
- Supabase Free for Postgres (with `pgvector` and full-text search), Auth and
  private Storage. Ownership is enforced with row-level security (RLS).
- Document processing runs **in the student's browser**: `pdfjs-dist` for PDF
  text, `transformers.js` for embeddings, and `tesseract.js` later for OCR. The
  browser uploads the original file plus extracted chunks and vectors.
- Search embeds the query in the browser and calls a Postgres function that
  combines full-text and vector ranking.

### B. Hybrid: Next.js on Vercel + Python FastAPI worker

- Same frontend and data layer, plus a Python service for extraction, OCR and
  embeddings (PyMuPDF, Tesseract, sentence-transformers).
- Best NLP tooling, but needs an always-on host. Free hosts sleep after
  inactivity (cold starts of 30 s or more, often with model reloads) and have
  little RAM for models. It adds a second deployment, a queue and service
  authentication.

### C. Supabase-centric: Edge Functions for processing

- Supabase Edge Functions can run a small built-in embedding model.
- Edge Functions have tight CPU/time limits that rule out PDF parsing and OCR
  of large documents, and they tie the core logic to one vendor's runtime.

## Decision

**Option A.** One Next.js app on Vercel, Supabase Free for data/auth/storage,
and document processing plus embeddings in the browser.

The embedding model starts as a compact 384-dimension sentence-embedding model
run with `transformers.js` (quantised, about 20–30 MB, downloaded once and
cached by the browser). The final model choice is benchmarked in Milestone 3
on a small labelled query set. Every chunk stores the model id, so the model
can be changed by re-embedding.

## Trade-offs

**Gains**

- $0 running cost; no worker to deploy, wake or monitor.
- Privacy: files and their text never go to any party except the student's own
  Supabase project. There is no third-party inference.
- One codebase in one language; works the same locally and in production.

**Costs**

- Processing needs the tab to stay open, and it is slower on weak devices. The
  UI must show progress and support resuming.
- The first semantic search or upload downloads the model once.
- The browser is untrusted. Extracted text and vectors are user-supplied data:
  they are only written to that user's own rows (RLS), and validated for size
  and shape. A user who tampers with them only affects their own workspace.
- Supabase Free limits: about 500 MB database, 1 GB storage, 50 MB per file;
  projects pause after a week of inactivity. Upload limits in the app are set
  below these.
- Vercel Hobby is for non-commercial use, which fits a hackathon.

## Consequences

- No Python service and no monorepo: the repository is a single Next.js app.
- Schema changes are SQL migrations under `supabase/migrations/`; local
  development uses the Supabase CLI with Docker.
- If server-side processing is ever needed (for example bulk re-indexing or
  better OCR), add a worker then. The chunk/embedding tables do not depend on
  where processing happens.
- Optional LLM features (grounded explanations, generated practice questions)
  stay behind a provider-neutral adapter and are off by default.
