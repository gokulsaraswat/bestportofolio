# WORKLOG: bestportofolio

Master status of all repos: platform/docs/WORKLOG.md (planning chat syncs it from here). Update this file after every step.

## Next chat: start here
1. Paste SHARED BLOCK + REPO SECTION from `docs/KICKOFF-PROMPT.md`, then read this file and `.claude-session.json`.
2. Pick up `.claude-session.json` → `sprint.todo_next` in order (see list). Ask Gokul before each step.
3. Local gotchas on Gokul's Mac (read before running anything):
   - GlobalProtect VPN blocks Postgres (5432/6543): `npm run db:check` / `db:seed` fail locally. Use the Supabase SQL editor (old project) or another network. Pages that need data can be checked on the live site.
   - Installing needs `NODE_AUTH_TOKEN` (GitHub token, `read:packages`) for `@gokulsaraswat/ui`: `export NODE_AUTH_TOKEN=$(gh auth token)` then `npm ci`.
   - No Docker on this Mac: `docker build` has never been run.
   - Browser pane is often hidden: framer-motion/CSS transitions freeze there; do not report frozen fades as bugs.
4. Another chat may be working here at the same time (security steps sec-*): pull before committing, commit only your own files.

## 2026-12-31 admin settings completeness slice (main)
- Audit: stored-only fake settings found — heroGreeting/heroCta/typingLines, title/description, primary/accent colour, fontFamily, layoutStyle, enableParticles, siteUrl/ogImage/favicon, showVisitorCount, showGithubStats, enableCustomCursor/cursorMagneticSnap, enableAutoEmbeds, contactEmail (legal only); section toggles hid nav only (pages/APIs still served); granular user permissions unenforced; dashboard published/health numbers fabricated; backup omitted blogIdeas/operationLogs and never restored messages.
- Fix: `src/lib/settings-registry.ts` single source of truth (114 site keys + all Profile columns, type/default/public), settings API validates/coerces, one DB update, operation log, public GET filters admin-only keys (contactEmail/phone conditional). Every key consumed: hero/sections hide+edit, colours/font/layout/default-theme, particles, custom cursor+magnetic, SEO metadata/robots/sitemap/RSS/llms, PWA manifest+prompt+SW toggle, social sync (GitHub+YouTube RSS cache, X/LinkedIn link-only), visitor counter, chat behaviour (model/threshold/count/max-words/extra prompt/title/welcome/suggestions/sources), MDX component toggles (generated from MDX_COMPONENT_NAMES), content display toggles, announcement/maintenance, backup defaults. Section off = nav+page 404+public API 404 (admin still passes). Granular permissions additive-enforced nav+API. Dashboard real counts. Backup complete (blogIdeas/messages restore deduped; users/logs export-only). Admin Settings UI config-driven 13 tabs; chat behaviour in AI Chat Bot. Inventory: docs/SETTINGS.md. No Prisma migration.
- Verified: esbuild syntax OK all touched files; registry/permissions unit tests PASS (coerce/enum/clamp/grants); key→consumer+admin grep audit PASS (only legacy musicUrl + sync caches non-editable by design). No local install/build (NODE_AUTH_TOKEN absent) — Vercel prod build is proof; live checks after deploy.

## 2026-12-31 music deep slice: playlist player + admin playlist manager (main, parent pushes/deploys)
- Audit found: single looping track, play/pause/mute only, non-seekable progress, volume persisted but not adjustable, muted not persisted, pause-on-hidden defeated Media Session, admin enableMusic default (off) disagreed with player (on unless false), no playlist/title/next/seek.
- Player (music-player.tsx rewrite): playlist with title/artist, play/pause/next/prev (prev restarts after 3s), seek + volume sliders, mute, shuffle, repeat all/one/off, track list, buffering/error state with bounded auto-skip, Media Session metadata + next/prev/seek handlers, keeps playing backgrounded, track/position/volume/mute/shuffle/repeat persist in localStorage (legacy state migrated), reload restores paused (no autoplay-with-sound, preload none until Play, data-saver/slow-2g note + no prefetch, reduced-motion disables equaliser). Phone: 44px targets, safe-area bottom-left above thumb nav, mini bar capped (100vw-11rem) so it never reaches chat (bottom-right z-50; player z-40, panel above mini bar), hidden in /admin.
- Admin: Settings → Music tab (music-settings.tsx): enable/disable, default volume, add by link or upload (audio ≤1.5MB data URL), add built-ins, title/artist edit, reorder up/down, per-track enable/disable, remove, preview play. Old Experiments music card removed; editor seeds from legacy musicUrl/built-ins.
- Storage/API additive, no Prisma change: musicPlaylist + musicDefaultVolume in siteSettings blob (backup/restore carries blob; old backups unchanged). PUT /api/settings sanitises (src/lib/music.ts: ≤50 tracks, https//path/data:audio only, caps, id dedupe); public GET rewrites uploaded data: tracks to GET /api/music/[id] (range 206 + cache, enabled-only) so audio bytes never ride in settings; admin GET keeps raw for save round-trip. Legacy musicUrl=/background-music.mp3 (live DB) resolves to both built-in tracks, matched first.
- Verified: esbuild syntax OK on all 7 touched files; node unit tests for sanitize/resolve/editor PASS; live (pre-deploy) mp3 + raone Range 206 + Cache-Control max-age=86400/SWR, /api/settings 200 {musicUrl,enableMusic:true}, /admin 200. No local install/typecheck/build (no NODE_AUTH_TOKEN for @gokulsaraswat/ui) — Vercel build on push is proof; after deploy verify player bundle strings, /api/music/<unknown> 404, settings still 200.
- Remaining: Ft to curate real playlist in /admin → Settings → Music (titles/artists/links or small uploads); bigger uploads need hosted links (no media storage wired, PRT-B-015).

## 2026-12-31 error-hunt: public junk content hidden (main)
- Live hunt: /, /about, /contact, /projects, /blog, /courses, /snippets, /privacy, /terms, /feed.xml, /llms.txt, /sitemap.xml 200; unknown route 404; /api/projects|blogs|courses|snippets|profile|settings|chat-status 200 (chat enabled); /api/comments bare 400 (params required, expected); GSpace + Markdown Studio external links 200. No Not Connected / sync-failed labels on public site.
- Fixed: test/sample rows no longer public — src/lib/public-content.ts denylist applied to public GET /api/projects|blogs|snippets (admin bypass, rows preserved for deletion), slug lookups 404 publicly, sitemap + RSS exclude them. Slugs: asdfasf, vite-is-too-fast, test-ing-snipped.
- Open (PRT-B-022): delete junk rows in admin + replace sample seed/avatar/diagrams/typo; /terms placeholder text from shared UI package.
- Spaces sync labels: artifact.list/status not available to this slice; no label changed. Local snapshot-sync JSONs exist for GSpace/Markdown-studio/admin/bestportofolio/gokulmobilize/platform.

## 2026-12-31 phone-first + installable PWA + final QA (main)
- Verified before: GitHub main ceeaef8 = local 90e4fb2 content (4 snapshot rounds deployed); live all public routes/admin/manifest/feed/sitemap 200, APIs 200, chat-status enabled, music 206 range, admin POSTs 401 unauth. Defects: manifest SVG-only icon + no service worker + no install prompt = not installable; no thumb nav; 36px header targets; iOS input zoom risk.
- PWA: manifest id/scope/lang/display_override/shortcuts + 192/512/maskable PNG icons generated by src/app/icons/[name]/route.tsx (ImageResponse, allowlist, immutable cache — no binaries in git); apple-touch-icon 180 + appleWebApp capable/black-translucent; viewport-fit=cover. public/sw.js: precache shell+offline+icons, navigations network-first -> cache -> /offline, /_next/static+icons cache-first, images SWR, never /api/ or /admin or non-GET; /sw.js served no-cache + Service-Worker-Allowed. src/components/site/pwa.tsx registers SW (prod), beforeinstallprompt install card (14-day dismiss), iOS Share->Add to Home Screen hint after 20s, hidden standalone/admin. New /offline page.
- Phone-first: fixed bottom thumb nav (Home/Projects/Blog/Courses/More, section toggles honoured, safe-area, active dot, md:hidden); chat/music/back-to-top raised above it on phone, chat panel height fits dvh; footer clearance 9.5rem+safe-area on phone; coarse-pointer 44px min targets (switch/checkbox/radio/slider exempt); phone fields 16px (no iOS zoom); header/bell/music/visitor-settings targets 44px on phone; admin h-dvh, 44px menu button, bottom clearance for floating widgets. Tablet/laptop unchanged (top nav md+, admin sidebar lg+).
- Not verified locally: install/build (no NODE_AUTH_TOKEN) — esbuild syntax check on new/edited TSX + node --check sw.js only; Vercel prod build + live manifest/icon/SW/offline probes are proof. Signed-in admin CRUD click-through still needs Ft session (unauth 401 matrix rechecked).
- Old DB backup untouched; no schema/env/content changes.

## 2026-12-31 A-Z QA pass (main)
- Live probes: all public routes/admin 200, unknown 404, sitemap/robots/manifest 200, chat-status enabled, admin APIs 401 unauth (GET+POST), public-write validation 400, music mp3 200. Content is still sample/thin (2 projects incl. junk slug, 5 short blogs, Go/System-Design courses) — Ft content decision, not code.
- Fixed: canonical/sitemap/JSON-LD/robots pointed at non-resolving gokulsaraswat.com -> src/lib/site-url.ts (live Vercel origin default, NEXT_PUBLIC_SITE_URL override for custom domain); favicon + OG/Twitter image (were 404 despite summary_large_image); markdown prose layer in globals.css (@tailwindcss/typography absent, prose classes styled nothing) + GFM pipe-table rendering in ContentRenderer (no remark-gfm); chat-status now honours enableRag like POST /api/chat; course mobile chapter selector collapsed by default + desktop sidebar always + nested active chapter stays expanded + true recursive chapter count; blog detail fetches by slug and renders body for embed types; music mute-before-play no longer loads audio; chat errors no longer leak raw server bodies; navbar sub-route active state/aria-current/Escape; reading-progress badge removed (collided with chat launcher); admin login glow overflow; safe-area bottoms for chat/music; footer clearance under floating widgets; landing load-error retry state.
- Added: /feed.xml RSS + /llms.txt from same DB/site facts, feed discovery in metadata, robots Disallow /api/.
- Not verified locally: install/build (NODE_AUTH_TOKEN absent for @gokulsaraswat/ui) — Vercel prod build is proof. Admin CRUD runtime still needs signed-in click-through; unauth probes + static guard trace only.

## 2026-12-31 landing + chat/music + MDX + GSpace + SEO (main, local commits, parent pushes)
- Landing clean-up (22abace): one-idea hero Backend SDE Java/Spring Boot + profile panel + icon/label actions; removed typing roles, carousel, tech marquee, invented stats (3+/30+/98%/30%), duplicate About section (dead components deleted). Proof strip = live content counts only (featured systems/articles/courses/chapters, omitted when zero); 2-4 featured systems with one-line skill filter; grouped stack once (non-interactive chips); writing/courses shelf; one contact close. Dark-main soft-green tokens in globals.css (DB primaryColor red is inert: never consumed publicly; admin defaults now soft-green — Ft/admin may still update the stored value for consistency), glass nav/overlays only, solid content, reduced-motion/transparency, one-line scrollable filter rows (blog type/category/tags, projects, snippets, landing) with aria-pressed/labels.
- MDX, not Markdoc (Ft correction): restricted MDX in src/lib/mdx.ts + registry src/components/content/content-renderer.tsx (Callout/Chart/Code/Video via existing embed-renderer/DataTable/Quiz/Timeline/Calendar), data-only JSON props, no JS execution from DB strings (full @mdx-js/next-mdx-remote rejected for XSS + no lockfile entry), admin insert bar + same-registry preview for blog/course, docs/MDX.md with Markdown Studio .md/.mdx compatibility plan (Studio paused, link only).
- GSpace inside portfolio: landing tile + footer Apps column to https://g-space-mauve.vercel.app/ (verified from gokulmobilize public/config.mock.json, not invented); Markdown Studio link https://gokulsaraswat.github.io/Markdown-studio/ kept link-only. GSpace feed section remains PRT-F-001.
- Chat/music everywhere (28888ff): root-layout LazyWidgets code-split (ssr false, LCP-safe); splash loader + custom cursor removed. Chat: suggested questions, citations (X-Chat-Sources, deduped), hero open-chat entry, glass panel, mobile sheet, aria. Music: opt-in only (no play-on-any-click), default /background-music.mp3 (verified 1.1MB in public/) unless admin musicUrl, hidden only if enableMusic=false, persistent pill, Media Session, pause-on-hidden/resume, volume+position persisted, preload none.
- RAG: ingest strips markdown/MDX (contentToPlainText), chunks 1500/150, replaces per (type, source_id), type allowlist; admin batch covers profile/blogs/projects/courses+chapters/snippets with citation URLs, replace default; scripts/rag-ingest.mjs strips MDX + deletes stale sources. ACTION: apply supabase/migrations/002_rag_snippet_type.sql in Supabase, then re-run batch ingest replace.
- SEO/perf/a11y: metadata without unverified employer/banking/years claims, metadataBase + canonical, JSON-LD Person+WebSite graph (worksFor/address only from profile DB), JSON-LD < escaping, sitemap honest lastModified, manifest soft-dark, security headers (nosniff/referrer/permissions/HSTS + CSP report-only; enforce after violation check), floating-element collision fixes (chat/music/TOC/back-to-top), admin icon-button aria-labels.
- Verification: static only (no NODE_AUTH_TOKEN, no install): MDX parser executed with node (nested/fence/unknown-tag cases), reference greps, CRLF restored on 4 files. Vercel build after parent push is proof; then check prod READY, landing, chat citations, music play, /api/chat-status, admin MDX insert/preview.
- Research applied vs rejected: applied one-idea hero/proof/2-4 systems/grouped stack/one-line filters/glass-nav/lazy chat+music/citations/opt-in music/headers report-only. Rejected: skill bars, logo wall, typed roles, particle/3D, autoplay, auto-open chat, custom cursor, splash, glass cards, invented metrics, full-MDX JS execution, nonce CSP, Markdoc/Quarto (Ft MDX correction).

## 2026-12-31 safe admin gaps + dead-code removal (main, local commit, parent pushes)
- Auth: getAdminSession DB-rechecks AdminUser every call (deleted/demoted/password-reset no longer keep token role up to 8 h; empty stored role keeps token role to avoid locking out legacy admin); /api/auth GET uses it. Edge proxy remains token-only outer gate.
- Viewer/editor leaks closed: blog/snippet drafts only for roles with that section (list, slug, detail; scheduled-live aligned), comments cannot attach to drafts, profile phone admin-only.
- Toggles enforced server-side via new src/lib/site-settings.ts: enableContact/enableComments block POST when explicitly false; chat requires chatBotEnabled=true and enableRag not false (fail-closed), plus caps 20 messages / 4000 chars each / 24000 total, role+content shape validated. Rate limit already in proxy (20/10min/IP, per-instance).
- Slug conflicts: Prisma P2002 -> 409 and empty generated slug -> 400 on blogs/projects/courses/snippets create+update.
- Settings GET: anonymous/non-admin gets public allowlist only (contactEmail + unknown blob keys admin-only); admin still gets full set for profile-settings.
- Granular permissions: documented decision NOT to enforce yet (src/lib/permissions.ts; user-manager label) -- additive would activate stale checkboxes incl. backup/users, restrictive could lock editors out; needs Ft call.
- Dead code removed (reference-search proof, grep clean after): src/components/ui/toggle.tsx, src/hooks/use-mobile.ts, tailwind.config.ts (Tailwind 4 CSS-first, components.json config empty, content paths nonexistent), deps @radix-ui/react-toggle + tailwindcss-animate (package.json + package-lock deletions-only; nothing else depended on them), unused getSetting/formatWordCount exports, duplicate parseSiteSettings, 6 stale README tree lines (upload/, db/, seed.ts, tailwind.config.ts).
- Doubtful, kept: public/background-music*.mp3 (musicUrl may point there from DB settings), scripts/gemini-check.mjs (unreferenced operator check), dotenv/sharp/react-dom/@types (tooling/implicit), sample DB content (content decision, not code).
- Not verified locally (no NODE_AUTH_TOKEN for @gokulsaraswat/ui, no install): typecheck/lint/build/runtime. Vercel build on push is the proof; check prod READY + /api/chat-status + admin login after.
- Remaining: PRT-B-012 granular decision + dashboard card gating, PRT-B-013 backup, PRT-B-014/015/016, RAG lifecycle (B-017), B-018 fake stats, B-019 actor/logs/typed validation, UI pass notes in PRT-I-001.

## 2026-12-31 static admin trace (branch muse/perfect-state-2026-12-31, local only, NOT pushed per Ft instruction)
- Read-only trace of every /admin section vs API route vs Prisma model; no install/build/run (no node_modules), so nothing here is runtime-verified. Next step needs Ft go-ahead: `npm ci` (needs NODE_AUTH_TOKEN for @gokulsaraswat/ui) + lint/typecheck/build + signed-in admin click-through per section.
- Fixed (PRT-B-020): field drops on create/update, todo history false diffs, limit NaN clamps, admin-user role validation + last-admin/self-delete guards, RAG batch profile crash + published-only blogs, setup-guide text, ARCHITECTURE RAG client correction.
- Open gaps logged as PRT-B-012..019 + PRT-D-001 (authz/session staleness, backup restore, profile/settings coverage + dead toggles, chapter embeds schema, migration drift, toggle enforcement/RAG lifecycle, dashboard fake stats, validation/actor/logs, platform redundancy). Decisions needed from Ft before fixing those (see backlog notes).

## Current state (2026-10-31, end of session)
- Live: https://bestportofolio.vercel.app (Vercel, auto-deploys `main`; builds failed from `9c4146a` until the PRT-B-001 fix `03972c2`, so live still serves the last good deploy until Vercel's rate limit resets). `gokulsaraswat.com` does not resolve.
- Data: OLD Supabase project (Prisma). Most live content is the old sample seed (Learn Go, System Design, 5 blogs, Banking Microservices project, snippets), plus test rows like project `asdfasf`.
- Node 24 (`.nvmrc`, `engines >=24 <25`), npm, one lockfile. `npm ci`, `lint`, `typecheck`, `build` pass; build needs no DB.
- Public pages verified live: `/`, about, projects + detail, blog + detail, courses + detail, snippets, contact, privacy, 404, and the 6 shared footer pages.
- `npm audit` (after `npm ci`, 2026-11-25): 3 high, not addressed.
- Security: findings sec-1..sec-6 (admin repo Phase 0 review) all fixed and live (last deploy `af2fcaa`). Summary in README "Security" and SECURITY.md "Security log".

## Decisions (Gokul, 2026-10-31)
- Keep the stack (Next ^16, React ^19, TS ^5, Tailwind ^4, Prisma ^6, zod ^4). No rewrite.
- Hosting is Vercel. Dockerfile + Caddyfile KEPT as a self-host option and fixed (not deleted).
- Sample data goes to the OLD Supabase project with `sample-` slugs; blog as hidden draft; project/course (no published flag) only briefly, then removed.
- Sitemap rendered on request (no DB at build). Node 24 pinned.
- Footer: shared `@gokulsaraswat/ui` Footer; Admin link and "Built with ♥" dropped; 6 missing footer pages use shared `LegalPage` placeholders; About/Contact/Privacy keep their own pages.
- Auth plan: login will be Google sign-in via Supabase Auth on the NEW platform project; the portfolio switches LAST, after the `admin` repo is verified. Until the planned data migration, do not change `DATABASE_URL`/Supabase env vars.
- Owner mode: commit + push to `main` after each step.

## Done (oldest first)
- 2026-11-25 Phase B security + bug fixes (one commit each; Vercel rate limited, verified locally with typecheck + lint + build):
  - PRT-B-003 roles server-side: `src/lib/permissions.ts` (`ROLE_PERMISSIONS`, `hasPermission`) shared by admin nav and `requirePermission(request, section)` in `src/lib/require-admin.ts`; 18 route files gated. Local `next start` matrix (signed test cookies, no writes): viewer + unknown role 403 on all 17 probes, each editor passes only its sections, admin passes all, mustChangePassword 403, no cookie 401.
  - PRT-B-004 phone out of public output: `GET /api/profile` omits `phone` unless the caller has a usable admin session (admin editor still receives it); `getPersonJsonLd` no longer emits `telephone`. tsc and eslint clean on both files.
  - PRT-B-005 no writes in public GETs: anonymous `GET /api/blogs` and `/api/snippets` no longer run `updateMany`; scheduled items whose `scheduledAt` has passed are treated as live at read time (list filter via `AND`, so the search `OR` is untouched; slug lookup uses `isLive`). The flip to `published=true` now runs only on an admin-session GET, so the admin list state is unchanged. tsc + eslint clean.
  - PRT-B-006 chat stops logging visitor content: removed the user-prompt, final-prompt and retrieved-docs console dumps from `src/app/api/chat/route.ts`; request/stage logs without content stay. tsc + eslint clean.
  - PRT-B-007 robots.txt: one `*` group, sitemap line added, `/admin` and `/admin-access-denied` disallowed; `/api/` stays crawlable because public pages render from client-side `/api/*` fetches.
  - PRT-B-008 new admin-guarded `GET /api/chat/config` (`rag-bot` permission) reports whether the three env vars are set without calling Gemini; `rag-settings.tsx` Re-check button and mount check use it. tsc + eslint clean.
  - PRT-B-009 F2 decided: do not mount it. Mounting would add site-wide shortcuts nobody asked for and the public site is being rebuilt in Astro; the component and its unused import in `layout.tsx` go to the Phase C unused-code list (grep proof then).
  - PRT-C-001 Phase C step 1: removed 18 unused dependencies (no import/require/dynamic import/config/script/css reference in src, scripts, prisma or root configs). 182 packages leave the lockfile. With those installed dirs moved out of node_modules (what npm ci would produce) tsc clean, eslint clean, next build ok (15 s, 39/39 pages); node_modules 1069 MB to 1004 MB. Kept: dotenv (zero refs, Prisma tooling may load it; needs Gokul), react-dom and sharp (Next uses them implicitly), @types/*. NOT pushed: npm ci on the new lockfile not run (no GitHub Packages token on this Mac) and main deploys to Vercel.
  - PRT-C-002 Phase C step 2: deleted `cookie-consent.tsx`, `blog-card.tsx`, `loader.tsx`, `project-card.tsx`, `admin/operation-logs-panel.tsx`, `lib/supabase.ts` and 24 unused shadcn files under `components/ui/` (accordion, aspect-ratio, avatar, breadcrumb, calendar, carousel, chart, collapsible, command, context-menu, form, hover-card, input-otp, menubar, navigation-menu, pagination, progress, radio-group, resizable, sidebar, slider, sonner, tabs, toggle-group). Proof: no `@/` or relative import of any of them anywhere (src, scripts, configs, docs excluded); tsc, eslint, next build (39/39 pages) clean after deletion. Gokul approved and ran the delete (local permission rules block `rm` for the agent).
  - PRT-C-003 Phase C step 3: removed 13 @radix-ui packages (accordion, aspect-ratio, avatar, collapsible, context-menu, hover-card, menubar, navigation-menu, progress, radio-group, slider, tabs, toggle-group), @supabase/supabase-js, cmdk, embla-carousel-react, input-otp, react-day-picker, react-hook-form, react-resizable-panels, sonner. 33 packages leave the lockfile (deletions only, no re-resolution). With those dirs moved out of node_modules: tsc, eslint clean, next build ok (39/39 pages). node_modules 1004 MB to 968 MB. Kept: prisma (CLI used by package.json scripts), dotenv, react-dom, sharp, eslint, @types/*.
  - PRT-B-010 CookieConsent removed from `src/app/layout.tsx` (Gokul approved 2026-11-26). The component file `src/components/site/cookie-consent.tsx` is now unreferenced and joins the unused-file deletion list (file deletion is blocked by the local permission rules; Gokul removes it or allows `rm`). tsc + eslint clean.
  - PRT-B-011 privacy page section 1 rewritten: chat questions go to Google Gemini and are not stored by us; no tracking or advertising cookies, only the admin sign-in session cookie; host may keep standard server logs. Wording approved by Gokul 2026-11-26. tsc + eslint clean.
  - PRT-B-002 F1: `comments` added to `rolePermissions.admin`, Comments section back in the admin nav.
- 2026-11-25 Phase A inventory + baseline: `docs/FEATURES.md` = parity checklist for the Astro rebuild (15 pages, 23 API route groups, 14 admin sections, SEO items, global widgets, PRT-F-001 as planned) with baseline numbers. Baseline: `npm ci` 62 s (clean clone), node_modules 1.0 GB, build 51 s cold / 12 s warm, lint 0 problems, typecheck pass; First Load JS gzip `/` 264 kB, `/blog/[slug]` 332 kB, `/projects/[slug]` 336 kB, `/admin` 461 kB (computed from `.next` manifests; Next 16 no longer prints it). Lighthouse (live, still the pre-9c4146a deploy) mobile/desktop perf: `/` 87/99, `/blog` 91/95, project 67/96 (mobile LCP 8.5 s). Findings F1-F4 in FEATURES.md section 7 (admin nav hides Comments; GlobalKeyboardShortcuts never mounted). Not deployed: Vercel rate limited; verified locally.
- 2026-11-25 Phase A kit fixes: CLAUDE.md standing rule (`626a02f`); `docs/PLATFORM-DOCS.md` replaces `docs/master/`, `docs/project/`, `WORKLOG-PROJECT.md` (`3a376cb`); `docs/ARCHITECTURE.md` added (`c4d3e58`); stale WORKLOG lines removed (seed.ts item, "production green", audit count).
- 2026-11-25 PRT-B-001 (P0): Vercel deploys failed since 9c4146a. Back to Prisma 6.19.3 (matches schema.prisma url/directUrl and the adapter-less src/lib/db.ts), removed unused @prisma/adapter-pg, pg and prisma.config.ts, lockfile regenerated (effect override now in sync). Verified in a clean clone: npm ci ok, npm run build ok (44 s), typecheck ok, lint ok. Vercel is rate limited until ~24 h after the last attempt, so this deploys on the next push after the reset.
- 2026-11-25: UI/motion upgrade queued as TODO only (no source changes). Prompt added to docs/KICKOFF-PROMPT.md; backlog item added; animation libs installed but unused (see backlog). PRT-I-001, PRT-X-001.
- `28c5e4e` Startup review; kickoff docs, WORKLOG, `.claude-session.json` committed.
- `80ff3db` `sitemap.ts` is `force-dynamic` (build no longer needs `DATABASE_URL`); Node 24 pinned.
- `b7d3783` Removed unused next-auth, z-ai-web-dev-sdk, next-intl, @wrksz/themes, bun-types.
- `57cae71` Dockerfile rewritten (node:24-alpine, `npm ci`, openssl for Prisma, standalone), `.dockerignore`, Caddyfile = env-driven HTTPS proxy (`DOMAIN`, `UPSTREAM`).
- `7168b56` `scripts/seed.mjs` (`npm run db:seed`, `-- --clean`): `sample-blog` (draft), `sample-project`, `sample-course` + 2 chapters; no admin user, no profile.
- `8d104aa` SECURITY sec-1: deleted `src/app/api/test/route.ts` (publicly returned `DATABASE_URL`) and unused `src/app/api/route.ts`. Vercel firewall rule also denies `/api/test` (403).
- `2b1187c` Live page check (sample rows inserted and deleted via Supabase SQL editor; confirmed gone).
- `f975822` Shared footer: `.npmrc` (`NODE_AUTH_TOKEN`), `tokens.css` + `styles.css` in `layout.tsx`, `footer.tsx` wraps shared `Footer`, `src/app/[legal]/page.tsx` serves terms, cookies, data-deletion, accessibility, sitemap, faq. `NODE_AUTH_TOKEN` set in Vercel by Gokul.
- `8a5d378` Vercel fix: `output: 'standalone'` broke Vercel builds from `57cae71` to `f975822` (`ENOENT .next/next-server.js.nft.json`). Now standalone only when `NEXT_OUTPUT=standalone` (set in Dockerfile).
- `485c935` SECURITY sec-2: `requireRole(request, 'admin')` (also blocks `mustChangePassword`) on admin-users, backup, settings PUT, profile PUT, ingest, operation-logs. Unauthenticated: 401 on all 8; public `GET /api/settings` 200.
- `95f686d` SECURITY sec-3: admin-users POST/PUT validate + hash passwords; `mustChangePassword: true` on create and admin reset. Not run end-to-end.
- `172fe10` SECURITY sec-4: `requireAdmin` on GET `messages/[id]`, `todos/[id]/history`, `blog-ideas/[id]`; blogs/snippets GET return only published items without an admin session (fixes public draft exposure).
- `08d06c0` SECURITY sec-5: `src/lib/pick-fields.ts` (`pickFields(body, Prisma.<Model>ScalarFieldEnum)`, drops id/createdAt/updatedAt + non-columns) on PUT `blogs/[id]`, `projects/[id]`, `courses/[courseId]` (blocks nested `chapters` writes) and `profile` create/update. Value types still checked by Prisma.
- `af2fcaa` SECURITY sec-6: `/api/contact` trims and limits name 80, email 160 (format checked), subject 200, message 4000; 400 with a clear message. Contact page now shows the server's error text. Valid submit not run locally (VPN blocks DB).

## Open items (need Gokul)
- [ ] URGENT: rotate the OLD Supabase DB password (it was publicly exposed via `/api/test`), update `DATABASE_URL`/`DIRECT_URL` in Vercel + local `.env`, redeploy. Gokul deferred this on 2026-10-31 ("update later"); until done, anyone who saw `/api/test` can reach the DB.
- [ ] Vercel Firewall rule `block-api-test` (deny path `/api/test`, returns 403) was added as a stopgap. The route is gone from code; keep or delete the rule (deleting it should give 404).
- [ ] Review real text for the 6 placeholder pages (terms, cookies, data-deletion, accessibility, sitemap, faq).
- [ ] Domain: `gokulsaraswat.com` does not resolve; `layout.tsx` metadata, `sitemap.ts` and `lib/jsonld.ts` use it as the site URL. Point the domain at Vercel or change BASE_URL.
- [ ] Live content is mostly old sample seed + test rows (`asdfasf`): replace with real content (admin) when ready.
- [ ] Vercel plan terms: Hobby is non-commercial (relevant later for client apps).

## Todo next (agent, ask Gokul before each)
1. Verify sec-3..sec-6 with the old admin (Gokul): create a user (weak password refused, new user must change password), drafts still listed in admin, edit + save a blog/project/course/profile, send a contact message.
2. Repo kit (platform/docs/REPO-KIT.md): `.github/workflows/ci.yml` (npm ci + lint + typecheck + build, `NODE_AUTH_TOKEN` secret), PR template, `docs/CONTRACTS.md`, `LICENSE`, GitHub description/topics/branch protection. CI would have caught the Vercel standalone break.
3. `npm audit`: review the 3 high findings; fix without major upgrades first.
4. Kickoff stack item 4: report whether Prisma 7 / a newer Next major is worth it (report only, no upgrade without OK).
5. Perf: lists fill after 3-10 s (client-side `/api/*` fetches); `/api/settings` fetched twice per page; `/api/auth` + `/api/chat-status` on every public page.
6. `docker build` proof on a machine with Docker: `NODE_AUTH_TOKEN=... docker build --secret id=NODE_AUTH_TOKEN,env=NODE_AUTH_TOKEN -t portfolio .`

## Later (from kickoff, in order)
- Switch MDX/markdown rendering to `@gokulsaraswat/mdx` registry (waits for platform to publish it).
- Read tile/config data from the hub if needed.
- Data migration to the NEW Supabase project (planned in admin section 2; separate step).
- After `admin` repo is verified: remove admin code + Prisma auth parts (`AdminUser`, session, TOTP), point auth to Supabase Auth (Google).
- Add `published` flag to `Project`/`Course` if hidden drafts are needed (Prisma schema change: log in WORKLOG/CONTRACTS first).

## Findings (report only)
- `GET /api/blogs` still runs the scheduled auto-publish `updateMany` on every request (a write in a public GET).
- `Project` and `Course` have no `published` flag; only `BlogPost`/`CodeSnippet` can be hidden.
- `package.json` name is still the scaffold name `nextjs_tailwind_shadcn_ts`.
- README has two overlapping deployment sections.

## Blockers / requests to other repos
- platform: `@gokulsaraswat/mdx` not published yet (blocks MDX switch). CONTRACTS base path for portfolio: root `/` (not yet listed in master CONTRACTS).
- admin: portfolio admin must keep sending the session cookie for drafts (sec-4); Project/Course lack a published flag (spec input).
- Local DB access blocked by company VPN (GlobalProtect) on Gokul's Mac.
- planning chat: sync to master `platform/docs/WORKLOG.md`: bestportofolio security sec-1..sec-6 done and live (`8d104aa`..`af2fcaa`); DB password rotation pending (Gokul).
- admin: role semantics now enforced server-side (only `admin` may use admin-users, backup, settings PUT, profile PUT, ingest, operation-logs; `editor`/`viewer` content only). The new admin should keep or replace this.

## Assumptions (2026-11-25, Phase A agent)
- First Load JS is computed (gzip of rootMainFiles + layout/page entry chunks from `.next` manifests), since Next 16 removed the column; compare later builds with the same method.
- Lighthouse numbers are single runs against the live site, which serves the last good deploy, not `main`.
- `npm ci` hit EPERM because a running `next dev` (port 3000) held `@next/swc-win32-x64-msvc/*.node`; the locked file was moved to the gitignored `build/` folder (not deleted) and `npm ci` then succeeded. Restart that dev server; `build/locked-next-swc.node.old` can be deleted once it is stopped.

## Reminders
- Never change `DATABASE_URL`/Supabase env vars or the Prisma schema without logging it here and in CONTRACTS.
- `.project-architecture.md` is generated (`./sync-architecture.sh`); `graphify-out/` refreshes on commit.
- Line endings are mixed in some files (e.g. `src/app/api/snippets/[id]/route.ts` has CRLF + LF lines, `admin-users/route.ts` is CRLF). Edit in place; do not normalise whole files (it bloats diffs).
- Deploy status without Vercel login: `gh api repos/gokulsaraswat/bestportofolio/commits/<sha>/status --jq '.statuses[]|{context,state}'`. Vercel build logs need Gokul (dashboard login).
- Vercel needs `NODE_AUTH_TOKEN` (read:packages) for `@gokulsaraswat/ui`; never set `NEXT_OUTPUT=standalone` on Vercel (breaks its builder).
- Public GETs of blogs/snippets return only published items without an admin session; public pages must keep requesting `published=true` and the admin UI must send its session cookie.

- 2026-11-26 Upgrade program: status of all 7 repos and how to resume is in platform/docs/UPGRADE-PROGRAM.md (read it first).

- 2026-12-31 design/settings/perf iteration: visitor settings +hide-chat/high-contrast/reset icon rows, chat respects hide, avif/webp+image cache, optimizePackageImports, static media/manifest cache headers, img decoding/fetchPriority.
