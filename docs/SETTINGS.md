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

## Profile (Profile columns)
name, shortname, occupation, company, tagline, bio, email, phone,
location, avatarUrl, resumeUrl, githubUrl, linkedinUrl, twitterUrl,
websiteUrl, youtube, spotify, codechef, leetcode, skills (home Stack
matrix), certifications, carouselImages, codeReviewPhilosophy,
agileExperience, heroTypingLines (home role lines), chatBotEnabled
(chat widget + `/api/chat` + `/api/chat-status`; `enableRag` is its
legacy twin, kept in sync by the settings route).
Consumers: home hero/socials, navbar/footer name+socials, About
(occupation/company/bio/tagline/socials/resume), Contact
(email/location/phone/socials), metadata/JSON-LD name.

## Hero & home sections
title, description (hero copy + metadata), heroGreeting, heroBadge,
heroCtaText/Url, heroSecondaryCtaText/Url, showHero, showHeroSocials,
showResumeButton, showProof, showStack, showWriting, showApps,
showHomeContact, projectsHeading/Subheading, stackHeading,
writingHeading, appsHeading, homeContactHeading/Text,
homeProjectCount, homeBlogCount, showGspace/gspaceUrl,
showMarkdownStudio/markdownStudioUrl. Consumer: `src/app/page.tsx`.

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

## Music (music slice keys, unchanged)
enableMusic, musicUrl (legacy), musicPlaylist, musicDefaultVolume.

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
