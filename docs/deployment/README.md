# Deployment

## Frontend: Vercel

- Project: `rewind` (Vercel Hobby, free tier)
- Production URL: https://rewind-tau-three.vercel.app
- Deploy from the CLI: `vercel deploy` (preview) or `vercel deploy --prod`.
  The first deployment of a new Vercel project is always a production one.
- Build command: `next build` (auto-detected). No `vercel.json` is needed.

### Environment variables

Set in Vercel > Project > Settings > Environment Variables, separately for
Preview and Production. See [.env.example](../../.env.example) for the list.
There are none yet; Supabase variables arrive in Milestone 1.

### Rollback

`vercel rollback` (or Vercel dashboard > Deployments > Promote an older
deployment). Database migrations are not rolled back automatically; write a
forward-fixing migration instead.

## Backend: Supabase

Not provisioned yet (Milestone 1). Free tier; see ADR 0001 for limits.
