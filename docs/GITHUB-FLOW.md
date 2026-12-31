# GitHub / Vercel / Supabase flow

- **main only, short-lived branches**: branch from `main`, PR back to
  `main`, squash-merge, delete branch. No long-lived branches.
- **CI**: `.github/workflows/ci.yml` — typecheck + lint on push/PR.
  Needs repo secret `NODE_AUTH_TOKEN` (read:packages) for the private
  `@gokulsaraswat/ui` package. NOTE: pushing workflow files needs the
  GitHub App `workflows` permission; until granted, add the file from
  the GitHub web UI (Add file → `.github/workflows/ci.yml`).
- **Vercel**: production deploys from `main`; PRs get preview
  deployments automatically. Enable Analytics + Speed Insights in the
  Vercel project dashboard (Analytics tab) — no code change needed
  for dashboard-level collection; `@vercel/analytics` package can be
  added once installs run with `NODE_AUTH_TOKEN`.
- **Supabase**: Postgres via Prisma (`DATABASE_URL` pooled +
  `DIRECT_URL` direct). Migrations: `prisma migrate deploy` against
  `DIRECT_URL`. Health: `GET /api/health` reports DB up/down.
- **InkForge ↔ Portfolio MDX**: same 21 components both sides
  (`src/lib/mdx.ts`). Create in InkForge → download `.mdx` → admin
  editor **Import MDX**; or **InkForge** button copies current MDX
  and opens InkForge to edit, then import back.
