# Rewind

Rewind turns a student's scattered academic resources and examination history
into connected, searchable knowledge, evidence-backed exam insights and
realistic study plans.

- **Find it by what you remember:** search notes and PDFs by meaning, with the
  source passage and page for every result.
- **Organise around the syllabus:** subjects, units and topics linked to
  resources and past-paper questions.
- **Past papers as evidence:** topic frequency, years and marks from
  previous-year papers, each metric traceable to the original question. A
  historical study signal, never a prediction.
- **Plan the time you have:** turn an exam date and available hours into a
  schedule you can adjust.

Core features work without any paid AI service. Document processing runs in
your browser, and your files are private to your account.

> **Status:** early development. See [PROJECT.md](PROJECT.md) for the full
> specification and [docs/architecture/decisions](docs/architecture/decisions)
> for architecture decisions.

## Tech stack

- Next.js (App Router), TypeScript (strict), Tailwind CSS, shadcn/ui
- Supabase: Postgres (full-text search + pgvector), Auth, Storage
- In-browser processing: PDF text extraction and sentence embeddings
- Deployed on Vercel

## Local development

Requirements: Node.js 20.9 or newer and npm. From Milestone 1, you also need
Docker, which the Supabase CLI uses to run a local database.

```bash
npm install
cp .env.example .env.local   # fill in values once Supabase is set up
npm run dev                  # http://localhost:3000
```

## Scripts

| Command             | What it does                               |
| ------------------- | ------------------------------------------ |
| `npm run dev`       | Start the development server               |
| `npm run build`     | Production build                           |
| `npm run lint`      | ESLint                                     |
| `npm run typecheck` | TypeScript type-check                      |
| `npm run test`      | Unit tests (Vitest)                        |
| `npm run check`     | Lint, type-check, test and build, in order |
| `npm run format`    | Format the codebase with Prettier          |

## Environment variables

See [.env.example](.env.example). Real values live in `.env.local` (never
committed) and in the Vercel project settings.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
