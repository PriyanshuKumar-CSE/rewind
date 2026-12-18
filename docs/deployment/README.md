# Deployment

## Frontend: Vercel

- Project: `rewind` (Vercel Hobby, free tier)
- Production URL: https://rewind-tau-three.vercel.app
- GitHub (`PriyanshuKumar-CSE/rewind`) is connected: every push to `main`
  deploys to production, and every other branch or pull request gets a
  preview URL. `vercel deploy` still works for manual deploys.
- Build command: `next build` (auto-detected).
- Functions run in `bom1` (Mumbai), set in [vercel.json](../../vercel.json), so
  they sit next to the database.

### Environment variables

The Supabase integration sets these for Production and Preview. The app reads
only the two public ones listed in [.env.example](../../.env.example):

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

The integration also adds `POSTGRES_*`, `SUPABASE_SECRET_KEY` and
`SUPABASE_SERVICE_ROLE_KEY`. The app does not use them. Never expose them to
the browser.

### Rollback

`vercel rollback` (or Vercel dashboard > Deployments > Promote an older
deployment). Database migrations are not rolled back automatically; write a
forward-fixing migration instead.

## Backend: Supabase

- Provisioned through the Vercel Marketplace as `rewind-db` (free plan,
  `ap-south-1` / Mumbai). Open it with `vercel integration open supabase`.
- Auth: email and password, with **Confirm email turned off**. The free
  built-in mailer only delivers to project team members.

### Applying migrations

Pull the production env to a temporary file outside the repo, apply, then
delete the file:

```sh
vercel env pull /tmp/prod.env --environment=production
DBURL=$(grep '^POSTGRES_URL_NON_POOLING=' /tmp/prod.env | cut -d= -f2- | tr -d '"')
npx supabase db push --remote="$DBURL" --dry-run   # check what will run
npx supabase db push --remote="$DBURL" --yes
rm /tmp/prod.env
```

Apply migrations before deploying code that depends on them.
