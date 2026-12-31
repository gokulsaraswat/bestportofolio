# BACKLOG: bestportofolio (PRT)

Rules: `RULES.md` section 4. Architecture: `docs/ARCHITECTURE.md`. Public-safe: no secrets, no employer material.
Priority: P0 broken/blocking or security, P1 important, P2 worthwhile, P3 nice to have.
Status: open, doing, blocked, done, dropped. Cross-repo: `needs:` waits on, `blocks:` is waited on by.

## Bugs
| ID | Title | Pri | Status | Needs/Blocks | Notes (where, repro, evidence) |
|---|---|---|---|---|---|
| PRT-B-001 | Vercel builds fail since 9c4146a (Prisma 7 upgrade + effect override without lockfile sync); live site stuck on 5973bc2 | P0 | done | | npm ci failed: "Missing: effect@3.22.5 from lock file"; schema.prisma + src/lib/db.ts are Prisma 6 style (url in schema, no adapter). Fix: Prisma 6.19.3, drop unused @prisma/adapter-pg + pg, remove prisma.config.ts, regenerate lockfile. Deploy waits for Vercel rate limit reset. |

| PRT-B-012 | Authz remaining: granular `AdminUser.permissions` checkboxes stored but deliberately not enforced (decision documented in src/lib/permissions.ts + UI label; needs Ft additive-vs-restrictive call; no snippet/message/comment editor role); dashboard cards navigate to sections the role lacks (API blocks); edge proxy still token-only (route handlers DB-recheck) | P1 | open | | Granular permissions now enforced additively (role union grants, nav+API incl. settings/backup/users/logs/rag-bot) 2026-12-31 settings slice; remaining: dashboard cards to lacked sections, edge proxy token-only. |
| PRT-B-013 | Backup/restore incomplete + unsafe: export omits BlogIdea, TodoHistory, OperationLog; messages + users exported but never restored; restore is non-transactional (partial restore on error), unvalidated (unknown fields fail mid-restore), todos/comments duplicate on re-restore, chapter parentId dropped (hierarchy lost), dialog says matching IDs but upsert is by slug | P1 | open | | Export now incl. blogIdeas+operationLogs; restore incl. blogIdeas+messages deduped; users/logs export-only by design 2026-12-31. Remaining: transactional/validated restore, todos/comments dedupe, chapter parentId. |
| PRT-B-014 | Admin cannot edit everything: no UI for Profile shortname/occupation/company/phone/bio/tagline/youtube/spotify/codechef/leetcode/codeReviewPhilosophy/agileExperience/skills/certifications/carouselImages (settings title/description are siteSettings, not occupation/bio); most siteSettings keys (colors, font, layout, feature toggles, SEO, footer) stored but never consumed by public site | P1 | done | | Done 2026-12-31 settings slice: all Profile fields editable, 114 registry keys all consumed (docs/SETTINGS.md). |
| PRT-B-015 | Content gaps: chapter `embeds` has UI + payload but no CourseChapter column (silently lost; needs schema decision); Course.embeds + BlogPost embedUrl/behindTheScenes/status have no admin UI; Project/Course have no published flag (no drafts); no media upload (URLs only, blog embed base64 excepted) | P1 | open | | course-manager.tsx, blog-manager.tsx, prisma/schema.prisma |
| PRT-B-016 | Prisma migration drift: only init migration; BlogIdea table + 17 columns (AdminUser permissions/mustChangePassword/lastLoginAt, Profile siteSettings, BlogPost category/scheduledAt/resourceLinks/status, Project architectureDiagrams, CourseChapter linked*/titleOverride, ContactMessage replied*, CodeSnippet scheduledAt/category) missing, so fresh DB from migrations breaks. Live DB presumably db-pushed; baseline before adding migration | P1 | open | | prisma/migrations/20260627213813_init vs prisma/schema.prisma |
| PRT-B-017 | RAG lifecycle remaining: apply supabase/migrations/002_rag_snippet_type.sql in Supabase (snippet CHECK), re-run batch ingest (replace) after deploy, verify citations live; chat rate limit is per-instance in-memory (proxy 20/10min/IP), not distributed. Done 2026-12-31: ingest strips markdown/MDX, chunks, replaces per (type, source_id); admin batch covers profile/blogs/projects/courses/snippets; rag-ingest.mjs strips MDX + deletes stale sources; chat dedupes sources + returns citations | P1 | open | | src/app/api/chat/route.ts, src/app/api/ingest/route.ts, rag-settings.tsx, supabase/migrations/002_rag_snippet_type.sql |
| PRT-B-018 | Dashboard numbers wrong/fake: published counts are fabricated percentages, health/uptime hardcoded, snippet count capped at 1 and logs at 20 by limit params other routes ignore (blogs/projects/courses/messages/todos return all rows for a count) | P2 | done | | Done 2026-12-31: real published/featured/chapter counts, health from API success, one fetch per entity. |
| PRT-B-019 | Validation/error quality remaining: wrong-typed fields surface as generic 500; operation-log actor is client-supplied `body.actor`; no operation logs for courses, profile/settings, admin-users, backup, ingest, contact create (slug duplicate=409 + empty-slug=400 done 2026-12-31 for blogs/projects/courses/snippets create+update) | P2 | open | | src/app/api/*/route.ts |

| PRT-B-022 | Public sample/test content + placeholder legal: junk rows hidden publicly 2026-12-31 via src/lib/public-content.ts denylist (project asdfasf, blog vite-is-too-fast, snippet test-ing-snipped w/ Gemini 503 stack + localhost link; admin still sees them — delete in admin, then drop slugs). Remaining Ft/admin: replace sample seed (Learn Go/System Design courses, 4 short blogs, Banking project w/ arch.icepanel.app/sample.svg diagrams, seeklogo snacks avatar, gokulsaraswat.com websiteUrl non-resolving, course 'Deisgn Big Apps' typo); /terms renders 'Placeholder: pending review' from @gokulsaraswat/ui — needs real text in platform package | P1 | open | | Live evidence 2026-12-31: /api/projects, /api/blogs, /api/snippets, /sitemap.xml, /feed.xml, /terms |

## Improvements
| ID | Title | Pri | Status | Needs/Blocks | Notes |
|---|---|---|---|---|---|
| PRT-I-001 | UI/motion upgrade in 3 passes: site, chat widget (visual only, /api/chat stream untouched), own admin | P2 | open | master: PLT-I-001 | Prompt: docs/KICKOFF-PROMPT.md "UI UPGRADE ADD-ON". Installed 2026-11-25: gsap, @gsap/react, lenis, @formkit/auto-animate (unused so far); keeps framer-motion ^12. Verify: typecheck, lint, build. UI notes 2026-12-31: landing cleaned (one-idea hero, verified proof, grouped stack once, GSpace tile), dark soft-green tokens + glass nav/overlays, one-line filter rows on blog/projects/snippets/landing, aria-labels on public + main admin icon buttons (done in landing/chat-music commits); remaining: admin surfaces hardcode bg-white/text-gray/dark: pairs (e.g. user-manager select) instead of dark soft-green tokens/glass nav; 12 admin managers each hand-roll fetch/loading/toast -- shared hook would cut redundancy; dashboard fake stats PRT-B-018. |

## Features
| ID | Title | Pri | Status | Needs/Blocks | Notes |
|---|---|---|---|---|---|
| PRT-F-001 | Show GSpace feed (`public/gspace-feed.json`: public projects + learning) as a "Now / learning in public" section | P2 | open | needs: GSP-X-010 (done) | Landing + footer now link GSpace (https://g-space-mauve.vercel.app/, verified from gokulmobilize hub config) and Markdown Studio link-only; feed section still open. Shape: { generatedAt, source, projects[{name,summary,status,stack[],repo,updatedAt}], learning[{title,status,url,tags[]}] } |
| PRT-F-002 | MDX content components (Ft 2026-12-31, supersedes Markdoc): restricted MDX registry done (Callout/Chart/Code/Video/DataTable/Quiz/Timeline/Calendar, admin insert + preview, docs/MDX.md); admin snippets teach registry string shapes + Timeline title honoured 2026-12-31 (legacy JSON read-only); remaining: shared registry package adoption (NODE_AUTH_TOKEN lockfile) | P2 | open | | src/lib/mdx.ts, src/components/content/content-renderer.tsx, docs/MDX.md |

## Ideas (unscoped, not committed to)
| ID | Idea | Pri | Status | Needs/Blocks | Notes |
|---|---|---|---|---|---|
| PRT-X-001 | Evaluate copy-in animation kits (Magic UI, React Bits, Aceternity UI) via the shadcn registry (components.json exists) | P3 | open | after PRT-I-001 pass A | Source-copy kits, not npm deps; each component needs review for a11y, reduced motion and bundle size. |

## Tech debt
| ID | Title | Pri | Status | Needs/Blocks | Notes |
|---|---|---|---|---|---|
| PRT-D-001 | Redundancy vs platform target: local AdminUser/session/TOTP-fields/permissions + own /admin + Prisma on OLD Supabase duplicate planned shared Supabase Auth (Google) + user_roles/RLS + admin repo + Astro public site; do not deepen local auth before migration decision | P2 | open | needs: platform/admin contracts | docs/CONTEXT.md, WORKLOG Later list |

## Done (recent)
| ID | Title | Commit | Date |
|---|---|---|---|
| PRT-I-003 | Admin compact shell (no auto-search, document scroll, phone bottom nav/tablet rail/laptop sidebar, de-boxed) + site-copy A-Z editable (139 fields) + live preview phone/tablet/laptop with unsaved edits | (this commit) | 2027-01-01 |
| PRT-F-003 | Music deep slice: playlist player (seek/volume/next/prev/shuffle/repeat/track list/Media Session/persistence, no autoplay, data-saver + reduced-motion, chat/thumb-nav coexistence) + admin Settings→Music playlist manager (link/upload≤1.5MB/reorder/enable/preview) + additive musicPlaylist/musicDefaultVolume settings + /api/music/[id] range streaming for uploads | (this commit) | 2026-12-31 |
| PRT-I-002 | Landing clean-up + chat/music everywhere + MDX components + GSpace tile + SEO/headers quick wins (static verification only; Vercel build is proof) | 22abace, 28888ff + SEO commit | 2026-12-31 |
| PRT-B-021 | Safe admin gaps + dead-code removal: DB-rechecked sessions (deleted/demoted/reset lose stale role), drafts only for section roles, phone admin-only, enableContact/enableComments/chat toggles enforced server-side, chat caps (20 msgs/4000 chars/24000 total; proxy rate 20/10min already), slug conflict 409 + empty slug 400, settings GET public allowlist (contactEmail/unknown keys admin-only), granular perms documented not-enforced + UI label; removed ui/toggle.tsx, use-mobile.ts, stale tailwind.config.ts, @radix-ui/react-toggle + tailwindcss-animate (package+lock deletions-only), unused getSetting/formatWordCount, duplicate parseSiteSettings, stale README tree lines. Static only; Vercel build is proof | (this commit) | 2026-12-31 |
| PRT-B-020 | Static admin trace fixes: create/update field drops (project complexity, blog behindTheScenes/status, course embeds, snippet embeds/scheduledAt/slug), todo history false diffs + done-on-create, operation-log/snippet limit NaN clamp, admin-user role validation + last-admin demote/self-delete guards, RAG batch profile-object crash + draft blogs ingested + setup-guide corrections | (branch muse/perfect-state-2026-12-31, see WORKLOG) | 2026-12-31 |
| PRT-B-011 | Privacy page said no personal data is collected automatically; it did not mention the chat assistant (Gemini), the admin session cookie or host logs | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-B-010 | Cookie banner mounted although the site sets no tracking cookies (contradicted the privacy page) | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-C-003 | Removed 21 dependencies that only the deleted files used (grep proof; build green on a simulated clean install) | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-C-002 | Deleted 30 unreferenced source files (grep proof); `src/proxy.ts` kept (Next loads it) | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-C-001 | Removed 18 unused dependencies (grep proof; tsc, eslint, build green without them); dotenv, react-dom, sharp, @types/* kept | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-B-009 | F2 decision: `GlobalKeyboardShortcuts` stays unmounted (no behaviour change) | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-B-008 | rag-settings status check POSTed a real chat request (Gemini call) on every open and reported OK on any HTTP result | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-B-007 | robots.txt had no sitemap and let crawlers into /admin | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-B-006 | `/api/chat` logged every visitor prompt (and the final RAG prompt) to the server console | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-B-005 | Public `GET /api/blogs` and `/api/snippets` wrote to the DB (auto-publish of scheduled items) on every anonymous request | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-B-004 | Public `GET /api/profile` and the Person JSON-LD exposed the phone number | (Phase B, see WORKLOG) | 2026-11-26 |
| PRT-B-003 | Roles were client-side only: any signed-in role (incl. viewer) could write every content/inbox/todo API | (Phase B, see WORKLOG) | 2026-11-25 |
| PRT-B-002 | Admin nav hid the Comments section (`rolePermissions.admin` lacked `comments`, FEATURES F1) | (Phase B, see WORKLOG) | 2026-11-25 |
