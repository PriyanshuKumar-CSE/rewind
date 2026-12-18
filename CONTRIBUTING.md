# Contributing to Rewind

## Workflow

1. Read [PROJECT.md](PROJECT.md) and the relevant
   [architecture decisions](docs/architecture/decisions).
2. Make the smallest coherent change: one vertical slice per pull request.
3. Add or update tests for business logic, scoring and access control.
4. Run `npm run check` (lint, type-check, tests, build). It must pass.
5. Update the docs when architecture, setup or behaviour changes.

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat: add academic workspace setup
fix: enforce resource ownership checks
test: cover question similarity ranking
docs: document deployment setup
```

Do not add co-author trailers or tool attribution lines to commits.

## Rules that matter most

- **Privacy:** every user-owned table has row-level security. Never log
  document contents. Never commit `.env*` files (except `.env.example`), keys
  or uploaded files.
- **No fake UI:** every visible control does something real, or is disabled
  with an explanation.
- **Evidence over guesses:** analytics link to their source questions and show
  sample sizes. Past-paper frequency is never described as a prediction.
- **Works without an LLM:** upload, search, analytics and planning must not
  depend on a generative model.

## Architecture decisions

Record significant decisions as numbered ADRs in
`docs/architecture/decisions/`, covering: context, options considered,
decision, trade-offs and consequences.
