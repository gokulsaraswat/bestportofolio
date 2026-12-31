# Settings inventory — every admin setting, end to end

Single source of truth: `src/lib/settings-registry.ts` (key, type,
default, public/admin-only). Storage: `Profile` columns (profile keys)
+ `Profile.siteSettings` JSON blob (site keys) — no Prisma migration.
Flow for every key: admin UI → `PUT /api/settings` (validated/coerced
against the registry, unknown keys ignored, one DB update, operation
log) → DB → consumer below. Anonymous `GET /api/settings` returns
public keys only; `contactEmail` only when `showContactEmail` is on,
`phone` only when `showPhone` is on, chat prompt/backup defaults never.

Rule: a setting with no consumer is a bug. Adding one means registry
entry + consumer + admin control in the same commit.

## Stale sample values (stored DB vs defaults)
Seeded demo values sat in the live Profile row while their keys were
stored-only; making the keys effective put them live (title "Full
Stack Developer", description "Hi, Amigos My Boyes", primaryColor
`#f73b3b`, accentColor `#ededed`, fontFamily `Inter`, sample
heroTypingLines, snack-logo avatarUrl). `STALE_SAMPLE_VALUES` in the
registry lists those exact values; resolution (`parseSiteSettings`,
`getSiteSettings`, settings/profile APIs, client hook) treats an
unconfirmed exact match as unset, so registry defaults apply
(Backend SDE title/description, soft-green `#4caf7d`/`#7fc8a9`,
geist, Backend SDE typing lines, no avatar) with no DB write and no
data loss — the stored row is untouched until the admin saves.
Deliberate use stays possible: saving that exact value in /admin
records a `<key>__confirmed` marker in the blob and the value then
resolves normally; saving any other value clears the marker.
Markers never appear in API responses. Public `GET /api/profile`
also strips the raw `siteSettings` blob (admin-only keys); public
settings come only from the filtered `GET /api/settings`.

## Profile (Profile columns)
name, shortname, occupation, company, tagline, bio, email, phone,
location, avatarUrl, resumeUrl, githubUrl, linkedinUrl, twitterUrl,
websiteUrl, youtube, spotify, codechef, leetcode, skills (home Stack
matrix), certifications, carouselImages, codeReviewPhilosophy,
agileExperience, heroTypingLines (home role lines), chatBotEnabled
(chat widget + `/api/chat` + `/api/chat-status`; `enableRag` is its
legacy twin, kept in sync by the settings route).
Consumers: home hero/socials, navbar/footer name+socials, About
(shortname heading, avatarUrl photo, occupation/company/bio/tagline/
socials/resume), Contact
(email/location/phone/socials), metadata/JSON-LD name.

## Hero & home sections
title, description (one sharp hero line + metadata), heroGreeting,
heroCtaText/Url (home contact close), showHero,
(heroBadge/showHeroSocials/heroSecondaryCtaText/Url deprecated —
"View systems" hero CTA removed 2026-12-31, Ft explicit;
2026-12-31 hero de-dupe — stored values kept, not rendered),
showResumeButton, showProof, showStack, showWriting, showApps,
showHomeContact, projectsHeading/Subheading, stackHeading,
writingHeading, appsHeading, homeContactHeading/Text,
homeProjectCount, homeBlogCount, showGspace/gspaceUrl,
showMarkdownStudio/markdownStudioUrl, showGate/gateUrl/gateName/
gateDesc/gateLogoUrl/gateVideoUrl (GATE 2027 app card, default link =
`/projects/gate-2027-cs-da` demo; paste live Space URL in admin).
Consumer: `src/app/page.tsx` + footer apps.
heroBackgroundType (none/photo/video/both/3d placeholder) +
heroBackgroundPhotoUrl (URL or capped admin upload, data: raster) +
heroBackgroundVideoUrl (https URL only) + heroBackgroundOverlay
(scrim 0-0.9) + heroBackgroundPosition: home hero background, default
none = clean look. navNameStyle (auto/full/initials): navbar name,
auto = full on home, jumping initials elsewhere/after scroll.
showcaseLayout (rails/grid) + showSnippetsRail: home horizontal
showcase rails. enableStackMarquee + stackMarqueeSpeed: animated
logo stack strip (home + About, Simple Icons CDN, text fallback).

## Appearance
primaryColor/accentColor (CSS `--primary`/`--ring`/`--accent`),
fontFamily (geist/inter/system/serif/mono → `--site-font`),
layoutStyle (modern/compact/wide → `html[data-layout]`),
defaultTheme (new visitors only), allowThemeToggle,
enableAnimations, enableParticles (canvas, desktop/motion-safe),
roundedCorners, enableCustomCursor + cursorMagneticSnap
(`src/components/site/site-effects.tsx`).

## Sections & features
enableBlog/Projects/Courses/Snippets/About/Contact: nav + footer +
home + page guard (section layout `notFound()`) + public API gate
(`sectionGate`, admin section holders still pass) + sitemap.
enableComments: comment UI + posting API. enableContact also gates
the contact API. showSearch, showNotifications,
showVisitorSettingsButton, showBackToTop, enableKeyboardShortcuts,
showBottomNav, showAnnouncement + announcementText/Url,
maintenanceMode + maintenanceMessage (overlay except `/admin`),
showVisitorCount (`/api/visit`, OperationLog rows, footer),
showGithubStats (social-sync cache, footer), showContactEmail +
contactEmail, showPhone.

## Content display
showShareButtons, showRelatedContent, showToc, showBreadcrumbs,
showReadingProgress, showViewCounter — gated inside each shared
component. enableAutoEmbeds: embed players vs plain links
(`embed-renderer`).
enableReadingList + readingListTitle + readingListMax: save-for-later
bookmarks on blog/project/course cards + blog header, `/saved` page and
footer link (per-device localStorage only, `src/lib/reading-list.ts`);
off hides buttons/link and shows a turned-off note on `/saved`.
enableListen + listenLabel + listenDefaultRate: on-device
text-to-speech on blog posts (`src/lib/listen-text.ts`, speed chips
0.9/1/1.15/1.3×); off hides the button. Visitors can hide either
per-device in display settings (`hideSaved`/`hideListen`).
enableSavedExport + savedExportLabel: download/copy the reading list
as Markdown from `/saved`; off hides only the export actions.
enableSavedSort: newest/oldest/title + kind filter chips on `/saved`
(per-device preference, junk-safe); off hides only the chips.
enablePrintView + printLabel: Print / save-as-PDF button in the share
row on blog + project detail; `@media print` layer in globals.css
hides header/footer/floating widgets and forces dark-on-white.
Off hides only the button (browser print still works).
enableRecentlyViewed + recentlyViewedTitle + recentlyViewedMax:
showListFilters: one-line search+dropdown filter rows on
blog/projects/courses/snippets/saved. enablePagination +
listPageSize: ?page= pagination on those lists.
showSampleContent + sampleContentLabel: static labelled sample
content (`src/lib/sample-content.ts`) merged into lists/home/detail
pages, never written to the DB; off hides it everywhere.
contactHeading/Intro/Availability/ResponseTime +
showContactAvailability/ResponseTime/Form/Socials/Resume/Location:
contact page material blocks.
per-device "Continue exploring" history of opened
posts/projects/courses on `/saved` (`src/lib/recently-viewed.ts`);
off stops recording and hides the row; visitors can hide it
per-device (`hideRecent`) and clear it on `/saved`.

## SEO
siteUrl (https canonical origin; else live origin), ogImage, favicon,
seoKeywords, twitterHandle, robotsIndex (metadata + `robots.ts` +
sitemap), enableRss (`/feed.xml`), enableLlmsTxt (`/llms.txt`).
Consumer: `generateMetadata`/`generateViewport` in root layout.

## PWA
enablePwa (service-worker register/unregister), enablePwaInstallPrompt,
pwaName, pwaShortName, pwaDescription, pwaThemeColor,
pwaBackgroundColor (manifest + viewport), pwaInstallDelaySec.
Consumers: `src/app/manifest.ts`, `src/components/site/pwa.tsx`.

## Social sync
socialSyncEnabled, githubUsername, youtubeChannelId, showLatestVideos;
caches socialSyncedAt, githubStatsCache, latestVideosCache written by
`POST /api/social-sync` (GitHub public API + YouTube RSS), rendered in
footer (stats) and home (latest videos). X/LinkedIn: link-only, no
public read API without a token.

## Chatbot (AI Chat Bot section)
chatTitle, chatWelcome, chatPlaceholder, chatSuggestions,
chatShowSuggestions, chatShowSources (widget); chatModel, chatMaxWords,
chatMatchThreshold, chatMatchCount, chatSystemPromptExtra (admin-only,
`/api/chat`). Data: ingest/batch/delete in the same section.

## MDX
mdxDisabledComponents (comma list; admin checkboxes generated from
`MDX_COMPONENT_NAMES`). Disabled = plain-markdown children on site +
hidden from editor insert bar.

## Music
enableMusic, musicUrl (legacy), musicPlaylist, musicDefaultVolume,
musicDefaultShuffle, musicDefaultRepeat (off/all/one), musicExpandSeconds
(10/15/20, default 10 — landing arrival expands + attempts play, then
collapses; visitor per-device override in Display settings) — admin defaults
for a visitor's first play; the visitor's own volume/mute/shuffle/
repeat/track/position then persist on their device. Player never
autoplays. Admin: Settings → Music (playlist add/link/upload/reorder,
enable, volume, shuffle, repeat).

## Backup
backupIncludeUsers, backupIncludeMessages (defaults when no entities
picked). Backup export/restore covers profile+settings, blogs,
projects, courses+chapters, snippets, messages, todos, comments,
blogIdeas; operationLogs + users are export-only (history/passwords).

## Users & roles
Role map (`src/lib/permissions.ts`) ∪ additive granular grants
(`AdminUser.permissions` checkboxes, every section grantable) enforced
in admin nav and `requirePermission`/`requireAnyPermission` on the
server, including settings/backup/users/logs/rag-bot sections.

## URL & colour safety
URL-valued settings/profile fields (hero CTAs, app cards, announcement,
site/OG/favicon, music, avatar/resume/socials) and colour settings
(primary/accent/PWA) are validated in `src/lib/settings-registry.ts`
via `src/lib/safe-url.ts`: unsafe schemes (`javascript:`, `data:`,
protocol-relative, credentialed) or non-hex colours are rejected on
save and read as unset/default if already stored. Embeds are
host-validated (YouTube/Spotify/X) and custom iframes are https-only
with a sandbox that cannot remove itself.

## Site copy A–Z (2027-01-01)
Settings → Site copy auto-generates controls from `SITE_COPY_FIELDS`
(142 fields, grouped Navigation/Footer/Home/Pages/About/Contact/
Legal & states/SEO page titles) over +135 registry keys. Covers nav
labels/order/bottom-nav order/logo, footer columns/tagline, home
kickers/proof/app cards (name/desc/logo/order), page headings and
empty states, About experience/education/achievement JSON items +
section order/toggles, contact copy, privacy body (`##` headings,
`{email}`), legal-pages JSON override, error/404/offline copy and
per-page SEO. Live preview (Settings → Preview, phone/tablet/laptop)
posts unsaved edits into the preview iframe; the public
`useAppSettings` hook merges public keys only, same-origin + embedded
only. Save persists via the same PUT /api/settings flow.
