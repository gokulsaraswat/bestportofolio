# One login (SSO) + PWA/APK + manual backup

## One login everywhere (most important)

Single identity = **one Supabase Auth project** shared by Portfolio,
GSpace, InkForge, G Mobilize and Super Admin. Same GitHub / Google /
email account signs in everywhere; each app only maps the verified
email to its own role.

Portfolio side (done in code):
- `/admin` sign-in: GitHub, Google, email magic link, password fallback.
- Owner by email: `OWNER_EMAILS` env (comma list), else Profile email.
  Owner makes Employees/Customers + tick-box permissions in Studio → People.
- Anyone else who signs in = Customer (read-only). UI never says
  Admin / Super Admin: Owner / Employee / Customer, cute toggle.

One-time setup (Ft, Supabase dashboard — no secrets in chat/code):
1. Authentication → Providers: enable GitHub, Google, Email.
   (GitHub/Google need OAuth apps created in those consoles; paste
   client id/secret only into Supabase.)
2. Authentication → URL Configuration → Redirect URLs: add each app,
   e.g. `https://bestportofolio.vercel.app/admin`,
   `https://g-space-mauve.vercel.app/**`,
   `https://gokulsaraswat.github.io/Markdown-studio/**`,
   `https://gokulmobilize.vercel.app/**`, Super Admin URL.
3. Vercel env (Portfolio): `OWNER_EMAILS`, `NEXT_PUBLIC_SUPABASE_URL`,
   `SUPABASE_SERVICE_ROLE_KEY` (already used for RAG), `AUTH_SECRET`.
4. Other apps: point them at the same Supabase project + anon key and
   verify the same JWT; role mapping per app stays local.

Until providers are enabled, social/email buttons show an honest
"not configured yet" and password sign-in keeps working.

## PWA + APK (PWA inside)

- Installable PWA: manifest (standalone, maskable icons, shortcuts),
  service worker precaches sections, visited blog/course/project
  pages readable offline, install prompt in-app.
- APK = Trusted Web Activity wrapping the same PWA (no second app):
  `npx @bubblewrap/cli init --manifest https://bestportofolio.vercel.app/manifest.webmanifest`
  then `bubblewrap build`; publish the generated
  `/.well-known/assetlinks.json` with the signing fingerprint, keep
  the keystore safe (losing it = new Play listing). Needs Ft's
  keystore/Play account — not generated in code.

## Manual backup

Studio → Backup: export JSON on demand (manual, Ft-triggered);
restore from the same screen. Keep a copy outside Vercel/Supabase
(Drive). Automatic/scheduled backup is intentionally not on.

## Later (Ft final say)

- Domain: later. SEO/AEO/agentic: later pass.
- Sample content: remove on production only on Ft's final say
  (Settings → showSampleContent off hides it instantly).
- Speed + animation: balanced — reduced-motion, data-saver and
  visitor toggles already gate heavy motion; keep it that way.
- Social sync + analytics: GitHub/YouTube sync in Settings; Vercel
  Web Analytics + Speed Insights in the Vercel dashboard.
