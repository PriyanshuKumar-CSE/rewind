# ADR 0002 — Ownership model: rows belong to users; no Workspace table yet

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

PROJECT.md lists a `Workspace` entity between `User` and academic data. Rewind
is single-user: each student has exactly one private workspace and there is no
sharing. A separate table would add a join and an extra layer of access
policies to every query, without enabling anything today.

## Options considered

1. **Workspace table:** `workspaces(owner_id)`, with every row referencing a
   workspace and policies that check workspace ownership.
2. **Direct ownership:** every user-owned row has `owner_id → auth.users`,
   and row-level security checks `owner_id = auth.uid()`.

## Decision

**Direct ownership (option 2).** A user's "workspace" is the set of rows they
own.

- Every user-owned table has `owner_id uuid not null default auth.uid()`, an
  index on `owner_id`, and four RLS policies (select/insert/update/delete),
  all restricted to `authenticated` with `owner_id = (select auth.uid())`.
- `anon` has no grants on user-owned tables.
- References between user-owned rows use composite foreign keys
  `(child_id, owner_id) → parent(id, owner_id)`, so a row can never point at
  another user's row, even if RLS were misconfigured.
- Application code also filters by `owner_id` (defence in depth, and
  index-friendly). The database stays the source of truth for access.

## Consequences

- Isolation is tested against a real database in `tests/db/ownership.test.ts`.
  Every new user-owned table must add equivalent tests.
- Adding sharing or multiple workspaces later means adding a `workspace_id`
  column and migrating policies. That is acceptable because sharing is out
  of scope.
