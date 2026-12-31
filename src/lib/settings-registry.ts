/**
 * Single source of truth for every admin-editable site setting.
 *
 * Before this registry the key list lived in three places (settings API,
 * profile-settings UI defaults, use-app-settings defaults) and drifted:
 * keys were saved to `Profile.siteSettings` that nothing consumed
 * (hero copy, colours, particles, SEO fields, cursor, auto-embeds,
 * visitor/GitHub stats). Every key below now has a real consumer —
 * see docs/SETTINGS.md for the key -> consumer map. Adding a setting
 * means: add it here, add its consumer, add its admin control.
 *
 * Pure data, no server imports, so client components can import it.
 * Storage: `Profile.siteSettings` JSON blob (no schema migration);
 * profile-column keys are mapped in PROFILE_FIELD_MAP below.
 */

import { safeHref, safeMediaSrc } from './safe-url'

export type SettingType = 'boolean' | 'string' | 'number' | 'enum' | 'json'

export interface SettingDef {
  type: SettingType
  default: boolean | string | number
  /** Anonymous visitors may read it via GET /api/settings. */
  public: boolean
  /** Allowed values for enum settings. */
  options?: readonly string[]
  min?: number
  max?: number
  maxLength?: number
}

const b = (def: boolean, pub = true): SettingDef => ({ type: 'boolean', default: def, public: pub })
const s = (def = '', pub = true, maxLength = 2000): SettingDef => ({
  type: 'string',
  default: def,
  public: pub,
  maxLength,
})
const n = (def: number, min: number, max: number): SettingDef => ({
  type: 'number',
  default: def,
  public: true,
  min,
  max,
})
const e = (def: string, options: readonly string[]): SettingDef => ({
  type: 'enum',
  default: def,
  public: true,
  options,
})

export const SITE_SETTINGS = {
  // ── Identity / hero copy (home hero + metadata) ──────────────────
  title: s('Backend SDE — Java / Spring Boot'),
  description: s(
    'APIs and microservices designed for failure — the systems, writing and courses below are the proof.'
  ),
  heroGreeting: s("Hi, I'm"),
  // Deprecated (2026-12-31 hero de-dupe): kept so stored values stay valid; not rendered.
  heroBadge: s('Java · Spring Boot · Distributed systems'),
  heroCtaText: s('Get in Touch'),
  heroCtaUrl: s('/contact'),
  // Deprecated (2026-12-31, Ft explicit): "View systems" hero CTA removed;
  // keys kept so stored values stay valid, not rendered, no admin control.
  heroSecondaryCtaText: s(''),
  heroSecondaryCtaUrl: s(''),
  showHero: b(true),
  // Deprecated (hero social pills removed; footer is the one social set).
  showHeroSocials: b(true),
  showResumeButton: b(true),
  // Uploaded resume PDF (data: URL, non-public; served by /api/resume).
  resumeData: s('', false, 950000),
  // Hero photo/video background (home hero). Default none = current
  // clean look. photo/video/both use the URLs below (photo may be an
  // admin upload stored as a capped data: URL); '3d' is a placeholder
  // animated gradient until a real 3D scene lands. Overlay is the
  // scrim strength that keeps hero text readable over media.
  heroBackgroundType: e('3d', ['none', 'photo', 'video', 'gif', 'both', '3d']),
  heroBackgroundPhotoUrl: s('', true, 900000),
  heroBackgroundVideoUrl: s(''),
  // GIF hero (admin picks ONE of photo/video/gif/none/3d; 'both' = video over photo).
  heroBackgroundGifUrl: s('', true, 900000),
  heroBackgroundOverlay: n(0.55, 0, 0.9),
  heroBackgroundPosition: e('center', ['center', 'top', 'bottom', 'left', 'right']),
  // Animated logo stack strip (home Stack + About). Off keeps the
  // grouped matrix only.
  // Navbar name: auto = full name on home, playful initials (GS) on
  // other pages / after scroll; full/initials pin it either way.
  navNameStyle: e('auto', ['auto', 'full', 'initials']),
  // Home showcase sections: horizontal snap rails or classic grids,
  // plus the snippets rail on home.
  showcaseLayout: e('rails', ['rails', 'grid']),
  showSnippetsRail: b(true),
  enableStackMarquee: b(true),
  stackMarqueeSpeed: e('normal', ['slow', 'normal', 'fast']),

  // ── Home sections: hide/edit ─────────────────────────────────────
  showProof: b(true),
  showStack: b(true),
  showWriting: b(true),
  showApps: b(true),
  showHomeContact: b(true),
  projectsHeading: s('Featured systems'),
  projectsSubheading: s('A few systems, explained — not a repo dump.'),
  stackHeading: s('Stack'),
  writingHeading: s('Writing & courses'),
  appsHeading: s('Also building'),
  homeContactHeading: s('Building backend systems that hold up?'),
  homeContactText: s("Let's talk about the system, the trade-offs, and what ships."),
  homeProjectCount: n(4, 1, 12),
  homeBlogCount: n(3, 0, 12),
  showGspace: b(true),
  gspaceUrl: s('https://g-space-mauve.vercel.app/'),
  // GATE 2027 CS + DA app card (like InkForge): demo detail page by
  // default; admin pastes the live Space URL here when ready.
  showGate: b(true),
  gateUrl: s('/projects/gate-2027-cs-da'),
  showMarkdownStudio: b(true),
  markdownStudioUrl: s('https://gokulsaraswat.github.io/Markdown-studio/'),
  // Ft round: InkForge is the public name; G Mobilize joins the apps
  // rail; per-app preview videos (click logo to play); stack category
  // labels off by default; footer role editable (not "Backend SDE");
  // discreet admin login (synonym label, toggleable, hidden default
  // footer link).
  markdownStudioName: s('InkForge'),
  showGmobilize: b(true),
  gmobilizeUrl: s('https://gokulmobilize.vercel.app/apps/'),
  gspaceVideoUrl: s(''),
  inkforgeVideoUrl: s(''),
  gmobilizeVideoUrl: s(''),
  gateVideoUrl: s(''),
  showStackCategories: b(false),
  // Ft: office projects first, then personal (admin reorderable order).
  projectOrder: e('office-first', ['office-first', 'personal-first', 'featured', 'newest']),
  // Landing media slides/hides revealing name + work.
  heroReveal: b(true),
  footerRole: s('Developer'),
  aboutSummary: s('Developer building APIs and services with Java and Spring Boot — systems designed for failure, explained clearly.'),
  aboutSummary2: s('I own the end-to-end SDLC: API design, production deployments and root-cause analysis, with scalable solutions that drive real impact.'),
  showAboutExperience: b(true),
  showAdminLogin: b(true),
  adminLoginLabel: s('✦'),

  // ── Appearance / themes ──────────────────────────────────────────
  primaryColor: s('#4caf7d'),
  accentColor: s('#7fc8a9'),
  fontFamily: e('geist', ['geist', 'inter', 'system', 'serif', 'mono']),
  layoutStyle: e('modern', ['modern', 'compact', 'wide']),
  defaultTheme: e('system', ['dark', 'light', 'system']),
  allowThemeToggle: b(true),
  enableAnimations: b(true),
  enableParticles: b(false),
  roundedCorners: b(true),
  enableCustomCursor: b(false),
  cursorMagneticSnap: b(true),

  // ── SEO / discovery ──────────────────────────────────────────────
  siteUrl: s(''),
  ogImage: s(''),
  favicon: s(''),
  seoKeywords: s(''),
  twitterHandle: s('@gokulsaraswat'),
  robotsIndex: b(true),
  enableRss: b(true),
  enableJsonFeed: b(true),
  enableHealthEndpoint: b(true),
  enableLlmsTxt: b(true),

  // ── Sections / features (nav + page guard + API guard) ───────────
  enableBlog: b(true),
  enableProjects: b(true),
  enableCourses: b(true),
  enableSnippets: b(true),
  enableAbout: b(true),
  enableContact: b(true),
  enableComments: b(true),
  // Legacy twin of Profile.chatBotEnabled; PUT keeps them in sync so
  // either switch controls the same chat (see settings route).
  enableRag: b(false),
  contactEmail: s('', false),
  showContactEmail: b(false),
  showPhone: b(true),
  // Contact page material — heading/intro/availability/response time
  // plus hide toggles for form/socials/resume/location blocks.
  contactHeading: s('Get in Touch'),
  contactIntro: s('Have a question or want to work together? Drop me a message.'),
  contactAvailability: s('Open to backend roles and interesting systems work.'),
  showContactAvailability: b(true),
  contactResponseTime: s('Usually replies within 2-3 days'),
  showContactResponseTime: b(false),
  showContactForm: b(true),
  showContactSocials: b(true),
  showContactResume: b(false),
  showContactLocation: b(true),

  // ── Chrome / widgets ─────────────────────────────────────────────
  showSearch: b(true),
  showNotifications: b(false), // Ft: notifications default OFF, minimal dot when on
  showVisitorSettingsButton: b(true),
  showBackToTop: b(true),
  showAdminLink: b(false),
  enableKeyboardShortcuts: b(true),
  showBottomNav: b(true),
  showAnnouncement: b(false),
  announcementText: s(''),
  announcementUrl: s(''),
  maintenanceMode: b(false),
  maintenanceMessage: s('Back soon — doing a quick upgrade.'),

  // ── Content display (blog/project/course detail) ─────────────────
  showShareButtons: b(true),
  showRelatedContent: b(true),
  showToc: b(true),
  showBreadcrumbs: b(true),
  showReadingProgress: b(false), // Ft: NO scroll progress bar by default
  showViewCounter: b(true),
  enableAutoEmbeds: b(true),
  // Reading list: per-device save-for-later (src/lib/reading-list.ts).
  // Off hides every Save button, the footer link and /saved content;
  // title/max are admin-editable, visitors can also hide it per-device.
  enableReadingList: b(true),
  readingListTitle: s('Saved for later'),
  readingListMax: n(50, 5, 200),
  // Listen: text-to-speech on blog posts (src/lib/listen-text.ts).
  // Off hides the button; label + default speed are admin-editable,
  // visitors can also hide it per-device and change speed while playing.
  enableListen: b(true),
  listenLabel: s('Listen'),
  listenDefaultRate: n(1, 0.5, 2),
  // Saved-list export: download/copy the reading list as Markdown
  // from /saved. Off hides only the export actions; the list stays.
  enableSavedExport: b(true),
  savedExportLabel: s('Export list'),
  // Saved-list sort/filter chips on /saved (per-device preference).
  // Off hides only the chips; the list stays newest-first.
  enableSavedSort: b(true),
  // Print / save-as-PDF on blog + project detail (share row button +
  // @media print layer in globals.css that drops chrome/widgets and
  // prints dark-on-white). Off hides only the button; browser print
  // still works. Label is admin-editable.
  enablePrintView: b(true),
  printLabel: s('Print / PDF'),
  // Recently viewed ("Continue exploring"): per-device history of
  // opened posts/projects/courses, shown on /saved
  // (src/lib/recently-viewed.ts). Off stops recording and hides the
  // row; title/max are admin-editable, visitors can hide per-device.
  // One-line dropdown filter rows on blog/projects/courses/snippets.
  // Off hides the filter row; content + pagination stay.
  showListFilters: b(true),
  // Pagination for content lists (?page=). Off shows everything.
  enablePagination: b(true),
  listPageSize: n(9, 3, 48),
  // Static sample/fake content (src/lib/sample-content.ts) merged into
  // lists + detail pages so the look can be judged; clearly labelled,
  // never written to the DB. Off hides every sample instantly.
  showSampleContent: b(true),
  sampleContentLabel: s('Sample'),
  enableRecentlyViewed: b(true),
  recentlyViewedTitle: s('Continue exploring'),
  recentlyViewedMax: n(6, 1, 12),

  // ── Stats ────────────────────────────────────────────────────────
  showVisitorCount: b(false),
  showGithubStats: b(false),

  // ── Footer ───────────────────────────────────────────────────────
  footerText: s(''),
  copyrightName: s('Gokul Saraswat'),

  // ── Music (playlist player; src/lib/music.ts) ────────────────────
  // Legacy single-track URL; musicPlaylist (array of tracks, validated
  // by sanitizeMusicPlaylist in the settings route) takes precedence.
  // Default '[]' is only the client-defaults placeholder: a stored
  // empty array means "no player", an absent key means built-ins.
  musicUrl: s(''),
  // On unless the admin explicitly stored false (live DB + player
  // semantics); the old admin UI default of false disagreed.
  enableMusic: b(true),
  musicPlaylist: { type: 'json', default: '[]', public: true },
  musicDefaultVolume: n(0.3, 0, 1),
  // Visitor's first-visit shuffle/repeat; their own choice persists
  // on-device afterwards (music-player localStorage).
  musicDefaultShuffle: b(false),
  musicDefaultRepeat: e('all', ['off', 'all', 'one']),
  // Seconds the full player stays expanded on landing arrival / after
  // play-pause before collapsing to the compact bar. Visitors can
  // override per-device in Display settings.
  musicExpandSeconds: e('10', ['10', '15', '20']),
  // Optional Spotify playlist/track embed shown in the expanded player.
  spotifyEmbedUrl: s(''),

  // ── PWA ──────────────────────────────────────────────────────────
  enablePwa: b(true),
  enablePwaInstallPrompt: b(true),
  pwaName: s('Gokul Saraswat — Backend SDE'),
  pwaShortName: s('Gokul Saraswat'),
  pwaDescription: s(
    "Backend SDE — Java / Spring Boot. APIs and services that stay up when traffic doesn't stay down."
  ),
  pwaThemeColor: s('#101613'),
  pwaBackgroundColor: s('#101613'),
  pwaInstallDelaySec: n(20, 0, 300),

  // ── Social sync (GitHub public API + YouTube RSS; X/LinkedIn have
  //    no public read API without a token, so they stay link-only) ──
  socialSyncEnabled: b(false),
  githubUsername: s('gokulsaraswat'),
  youtubeChannelId: s(''),
  showLatestVideos: b(false),
  // Written by POST /api/social-sync, read by home/footer. Not edited
  // by hand in the admin UI (shown read-only there).
  socialSyncedAt: s(''),
  githubStatsCache: s('', true, 20000),
  latestVideosCache: s('', true, 20000),

  // ── Chatbot ──────────────────────────────────────────────────────
  chatTitle: s('Ask about Gokul'),
  chatWelcome: s(
    "Hi! I'm Gokul's AI assistant. Ask me anything about his projects, blog posts, skills, or experience."
  ),
  chatPlaceholder: s('Ask about projects, skills, blogs…'),
  chatSuggestions: s('What backend systems has Gokul built?\nWhat is his Java / Spring Boot experience?\nShow his courses and writing\nHow can I contact Gokul?'),
  chatShowSuggestions: b(true),
  chatShowSources: b(true),
  // Ft: human, lightly comic replies with links (train via chatSystemPromptExtra).
  chatTone: e('comic', ['comic', 'human', 'professional']),
  enableLanguages: b(true),
  // Home section drag order (admin Sections tab), comma list of keys.
  homeSectionOrder: s('hero,proof,projects,stack,writing,snippets,apps,videos,contact'),
  // Full-screen error/offline media (video/GIF/SVG/image) + headings.
  errorMediaUrl: s(''),
  offlineMediaUrl: s(''),
  errorHeading: s(''),
  offlineHeading: s(''),
  enablePageTransition: b(true),
  chatModel: e('gemini-2.5-flash', ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash']),
  chatSystemPromptExtra: s('', false, 4000),
  chatMaxWords: n(200, 50, 1000),
  chatMatchThreshold: n(0.2, 0, 1),
  chatMatchCount: n(5, 1, 20),

  // ── MDX components: comma list of disabled component names
  //    (admin checkboxes are generated from MDX_COMPONENT_NAMES, so
  //    new components are toggleable with no registry change) ──────
  mdxDisabledComponents: s(''),


  // ── Site copy A–Z (Ft): every public heading/label/order/toggle
  //    below is admin-editable in Settings → Site copy; defaults are
  //    the previous hardcoded copy, consumers read via useAppSettings
  //    (client) or stringSetting/boolSetting (server metadata/legal).
  navHomeLabel: s("Home", true, 2000),
  navAboutLabel: s("About", true, 2000),
  navProjectsLabel: s("Projects", true, 2000),
  navBlogLabel: s("Blog", true, 2000),
  navCoursesLabel: s("Courses", true, 2000),
  navSnippetsLabel: s("Snippets", true, 2000),
  navContactLabel: s("Contact", true, 2000),
  navOrder: s("home,about,projects,blog,courses,snippets,contact", true, 2000),
  bottomNavOrder: s("home,projects,blog,courses", true, 2000),
  showNavSocials: b(true),
  logoUrl: s("", true, 2000),
  searchPlaceholder: s("Search blogs, projects, courses, snippets", true, 2000),
  searchEmptyText: s("No results. Try another word.", true, 2000),
  chatLauncherLabel: s("Ask AI", true, 2000),
  chatHintLabel: s("Ask about my work", true, 2000),
  footerExploreTitle: s("Explore", true, 2000),
  footerLearnTitle: s("Learn", true, 2000),
  footerAppsTitle: s("Apps", true, 2000),
  showFooterApps: b(true),
  showFooterSocials: b(true),
  footerTagline: s("{role} — Java / Spring Boot. APIs and services that stay up when traffic doesn't stay down.", true, 2000),
  proofProjectsLabel: s("Featured systems", true, 2000),
  proofArticlesLabel: s("Articles published", true, 2000),
  proofCoursesLabel: s("Courses", true, 2000),
  proofChaptersLabel: s("Course chapters", true, 2000),
  projectsKicker: s("01 — Systems", true, 2000),
  stackKicker: s("02 — Stack", true, 2000),
  writingKicker: s("03 — Writing", true, 2000),
  snippetsKicker: s("04 — Snippets", true, 2000),
  appsKicker: s("05 — Apps", true, 2000),
  stackSubheading: s("Grouped by layer, once. Project cards carry their own stack.", true, 2000),
  snippetsHeading: s("Code & designs", true, 2000),
  snippetsSubheading: s("Snippets, HLD/LLD sketches and API designs — swipe through.", true, 2000),
  viewAllLabel: s("View all", true, 2000),
  allSnippetsLabel: s("All snippets", true, 2000),
  browseWritingLabel: s("Browse writing", true, 2000),
  browseCoursesLabel: s("Browse courses", true, 2000),
  latestVideosHeading: s("Latest videos", true, 2000),
  watchOnYoutubeLabel: s("Watch on YouTube", true, 2000),
  emailMeLabel: s("Email me", true, 2000),
  resumeLabel: s("Resume", true, 2000),
  homeProjectsEmptyText: s("Featured systems are on the way.", true, 2000),
  gspaceName: s("GSpace", true, 2000),
  gspaceDesc: s("Notes & progress, offline-first", true, 2000),
  inkforgeDesc: s("Markdown Studio — write .md / .mdx beautifully", true, 2000),
  gmobilizeName: s("G Mobilize", true, 2000),
  gmobilizeDesc: s("Every app, one thumb away", true, 2000),
  gateName: s("GATE 2027 CS + DA", true, 2000),
  gateDesc: s("GATE prep tracker — syllabus, PYQs, tests, progress", true, 2000),
  gspaceLogoUrl: s("", true, 2000),
  inkforgeLogoUrl: s("", true, 2000),
  gmobilizeLogoUrl: s("", true, 2000),
  gateLogoUrl: s("", true, 2000),
  appsOrder: s("gate,gspace,inkforge,gmobilize", true, 2000),
  blogPageHeading: s("Blog", true, 2000),
  blogPageSubheading: s("Articles, videos, playlists, and thoughts", true, 2000),
  blogSearchPlaceholder: s("Search posts...", true, 2000),
  blogEmptyText: s("No blog posts yet.", true, 2000),
  blogNoMatchText: s("No posts match your filters.", true, 2000),
  projectsPageHeading: s("Projects", true, 2000),
  projectsPageSubheading: s("A curated selection of my work — quality over quantity", true, 2000),
  projectsSearchPlaceholder: s("Search", true, 2000),
  projectsEmptyText: s("No projects yet. Add them from the admin panel!", true, 2000),
  projectsNoMatchText: s("No projects match your filters.", true, 2000),
  coursesPageHeading: s("Courses", true, 2000),
  coursesPageSubheading: s("Structured learning paths I've created", true, 2000),
  coursesSearchPlaceholder: s("Search courses...", true, 2000),
  coursesEmptyText: s("No courses yet.", true, 2000),
  coursesNoMatchText: s("No courses match your filters.", true, 2000),
  snippetsPageHeading: s("Snippets", true, 2000),
  snippetsPageSubheading: s("Code, HLD, LLD & API designs", true, 2000),
  snippetsSearchPlaceholder: s("Search", true, 2000),
  snippetsEmptyText: s("No snippets yet", true, 2000),
  snippetsEmptySubtext: s("Check back later for code, designs, and more.", true, 2000),
  savedSubheading: s("On this device", true, 2000),
  savedEmptyText: s("Nothing saved yet. Tap the bookmark on any post, project or course and it lands here.", true, 2000),
  clearFiltersLabel: s("Clear all filters", true, 2000),
  retryLabel: s("Retry", true, 2000),
  relatedHeading: s("You Might Also Like", true, 2000),
  tocHeading: s("On this page", true, 2000),
  shareLabel: s("Share:", true, 2000),
  commentsEmptyText: s("No comments — be the first", true, 2000),
  aboutHeadingPrefix: s("About", true, 2000),
  experienceHeading: s("Experience", true, 2000),
  educationHeading: s("Education", true, 2000),
  certificationsHeading: s("Certifications", true, 2000),
  achievementsHeading: s("Achievements", true, 2000),
  connectHeading: s("Connect", true, 2000),
  philosophyHeading: s("Engineering Philosophy", true, 2000),
  codeReviewsHeading: s("Code Reviews", true, 2000),
  agileHeading: s("Agile & Scrum", true, 2000),
  showEducation: b(true),
  showCertifications: b(true),
  showAchievements: b(true),
  showConnect: b(true),
  showPhilosophy: b(true),
  showAboutStack: b(true),
  showAboutSummary: b(true),
  showAboutCarousel: b(true),
  aboutSectionOrder: s("stack,summary,experience,education,certifications,achievements,carousel,connect,philosophy", true, 2000),
  contactEmailLabel: s("Email", true, 2000),
  contactLocationLabel: s("Location", true, 2000),
  contactPhoneLabel: s("Phone", true, 2000),
  contactConnectHeading: s("Connect", true, 2000),
  contactMessagePlaceholder: s("What's on your mind?", true, 2000),
  contactNamePlaceholder: s("Your name", true, 2000),
  contactSubjectPlaceholder: s("Subject (optional)", true, 2000),
  contactStep2Heading: s("Almost there — who's this from?", true, 2000),
  contactSuccessTitle: s("Message sent!", true, 2000),
  contactSuccessText: s("Thank you for reaching out. I'll get back to you soon.", true, 2000),
  privacyHeading: s("Privacy Policy", true, 2000),
  privacyUpdated: s("Last updated: June 2026", true, 2000),
  showPrivacy: b(true),
  legalContactEmail: s("", true, 2000),
  errorText: s("This page hit an unexpected error. Try again, or head back home — your saved pages are safe.", true, 2000),
  notFoundHeading: s("Lost?", true, 2000),
  notFoundText: s("The page you're looking for doesn't exist or has been moved. Let's get you back on track.", true, 2000),
  offlineText: s("This page isn't saved on your device yet. Pages you've already opened still work — reconnect and try again for everything else.", true, 2000),
  goHomeLabel: s("Go home", true, 2000),
  tryAgainLabel: s("Try again", true, 2000),
  savedPagesLabel: s("Saved pages", true, 2000),
  blogSeoTitle: s("Blog", true, 2000),
  blogSeoDescription: s("Thoughts on backend engineering, Java, Spring Boot, microservices, system design, and more by Gokul Saraswat.", true, 2000),
  projectsSeoTitle: s("Projects", true, 2000),
  projectsSeoDescription: s("Featured projects and work by Gokul Saraswat — enterprise banking microservices, APIs, and full-stack applications.", true, 2000),
  coursesSeoTitle: s("Courses", true, 2000),
  coursesSeoDescription: s("Free structured learning paths on Go, System Design, and more by Gokul Saraswat.", true, 2000),
  snippetsSeoTitle: s("Snippets", true, 2000),
  snippetsSeoDescription: s("Code snippets, HLDs, LLDs, API designs, DB designs, and more by Gokul Saraswat.", true, 2000),
  aboutSeoTitle: s("About", true, 2000),
  aboutSeoDescription: s("Backend Engineer with 3 years of experience architecting high-availability microservices for enterprise banking at Oracle Financial Services.", true, 2000),
  contactSeoTitle: s("Contact", true, 2000),
  contactSeoDescription: s("Get in touch with Gokul Saraswat for freelance work, collaboration, or just to say hello.", true, 2000),
  experienceItems: s("[{\"title\": \"Associate Consultant\", \"period\": \"3 Years\", \"org\": \"Oracle Financial Services Software \\u00b7 Bangalore, India\", \"bullets\": [\"Designed and implemented a Report Microservice to aggregate complex transactional and audit data from Oracle BIP using optimized SQL, delivering Base64-encoded PDF/Excel output via Spring Boot REST APIs.\", \"Integrated reporting services as virtual layers in Oracle Banking Microservices Architecture (OBX) using OJET, designing dynamic menu hierarchies for custom enterprise banking modules.\", \"Engineered end-to-end backend integrations and WebLogic server optimizations, decreasing API transaction latency by 30% across multiple global banking rollouts.\", \"Formulated 30+ RESTful APIs utilizing standardized microservices configuration, mitigating system integration friction and ensuring atomic transactional behavior.\", \"Delivered Tier-3 production support for high-availability banking apps, resolving 100+ critical production bottlenecks (RCA) to maintain 98% system uptime.\", \"Managed EOD batch processing and data migration for 1 year of historical core banking transactions, guaranteeing 99.9% data integrity and zero cutover loss.\"]}, {\"title\": \"SDE Intern\", \"period\": \"Feb 2023 \\u2013 Jul 2023\", \"org\": \"Devsnest \\u00b7 Bangalore, India\", \"bullets\": [\"Developed a React-JS frontend featuring Firebase Authentication and Redis caching, reducing application latency by 30%.\", \"Contributed to an Agile team of 5, ensuring timely sprint deliveries and high-quality feature implementation.\"]}]", true, 20000),
  educationItems: s("[{\"title\": \"BE in Information Science and Engineering\", \"org\": \"BMS Institute Of Technology and Management \\u00b7 August 2019 \\u2013 June 2023\", \"detail\": \"Bangalore, India\"}]", true, 20000),
  achievementItems: s("[{\"title\": \"3 Stars\", \"subtitle\": \"CodeChef Rating: 1414\", \"description\": \"500+ problems across LeetCode, CodeChef, and GeeksforGeeks\", \"url\": \"https://www.codechef.com/\"}, {\"title\": \"30%\", \"subtitle\": \"API Latency Reduction\", \"description\": \"Through WebLogic optimizations across global banking rollouts\", \"url\": \"\"}]", true, 20000),
  privacyBody: s("## 1. Information We Collect\nWhen you use the contact form on this website, we collect your name, email address, and the content of your message. If you use the chat assistant, your question is sent to Google's Gemini API to generate an answer and is not stored on our servers. This site sets no tracking or advertising cookies; the only cookie is a sign-in session cookie used by the site owner in the admin area. Our hosting provider may keep standard server logs (for example IP address and request time).\n\n## 2. How We Use Your Information\nThe information collected through the contact form is used solely to respond to your inquiry. We do not sell, share, or distribute your personal information to any third parties.\n\n## 3. Data Storage\nYour contact form submissions are stored securely and are accessible only to the website administrator. Data is retained only as long as necessary to respond to your inquiry.\n\n## 4. Third-Party Services\nThis website may embed content from third-party services such as YouTube, Spotify, and Twitter/X. These services have their own privacy policies, and we encourage you to review them. We do not control and are not responsible for the privacy practices of these third-party services.\n\n## 5. Your Rights\nYou have the right to request access to, correction of, or deletion of any personal data you have provided. To exercise these rights, please contact us at {email}.\n\n## 6. Security\nWe implement appropriate security measures to protect your personal information. However, no method of transmission over the Internet is 100% secure, and we cannot guarantee absolute security.\n\n## 7. Changes to This Policy\nWe may update this privacy policy from time to time. Any changes will be posted on this page with an updated revision date.\n\n## 8. Contact\nIf you have questions about this privacy policy, please contact us at {email}.", true, 20000),
  legalPagesBody: s("", true, 20000),

  // ── Backup defaults (used when no entities are picked) ───────────
  backupIncludeUsers: b(true, false),
  backupIncludeMessages: b(true, false),
} as const satisfies Record<string, SettingDef>

/** Admin Settings → Site copy: auto-generated controls (one per key). */
export const SITE_COPY_FIELDS: readonly { group: string; key: SiteSettingKey; label: string; rows: number }[] = [
  { group: "Navigation", key: "navHomeLabel", label: "Home label", rows: 0 },
  { group: "Navigation", key: "navAboutLabel", label: "About label", rows: 0 },
  { group: "Navigation", key: "navProjectsLabel", label: "Projects label", rows: 0 },
  { group: "Navigation", key: "navBlogLabel", label: "Blog label", rows: 0 },
  { group: "Navigation", key: "navCoursesLabel", label: "Courses label", rows: 0 },
  { group: "Navigation", key: "navSnippetsLabel", label: "Snippets label", rows: 0 },
  { group: "Navigation", key: "navContactLabel", label: "Contact label", rows: 0 },
  { group: "Navigation", key: "navOrder", label: "Nav order (home,about,projects,blog,courses,snippets,contact)", rows: 0 },
  { group: "Navigation", key: "bottomNavOrder", label: "Phone bottom-nav order (max 4 shown + More)", rows: 0 },
  { group: "Navigation", key: "showNavSocials", label: "Social icons in menu", rows: 0 },
  { group: "Navigation", key: "logoUrl", label: "Logo image URL (nav; blank = dot + name)", rows: 0 },
  { group: "Navigation", key: "searchPlaceholder", label: "Search placeholder", rows: 0 },
  { group: "Navigation", key: "searchEmptyText", label: "Search: no results text", rows: 0 },
  { group: "Navigation", key: "chatLauncherLabel", label: "Chat launcher label", rows: 0 },
  { group: "Navigation", key: "chatHintLabel", label: "Chat hint label", rows: 0 },
  { group: "Footer", key: "footerExploreTitle", label: "Explore column title", rows: 0 },
  { group: "Footer", key: "footerLearnTitle", label: "Learn column title", rows: 0 },
  { group: "Footer", key: "footerAppsTitle", label: "Apps column title", rows: 0 },
  { group: "Footer", key: "showFooterApps", label: "Apps column", rows: 0 },
  { group: "Footer", key: "showFooterSocials", label: "Social icons", rows: 0 },
  { group: "Footer", key: "footerTagline", label: "Tagline ({role} = footer role)", rows: 2 },
  { group: "Home", key: "proofProjectsLabel", label: "Proof: projects label", rows: 0 },
  { group: "Home", key: "proofArticlesLabel", label: "Proof: articles label", rows: 0 },
  { group: "Home", key: "proofCoursesLabel", label: "Proof: courses label", rows: 0 },
  { group: "Home", key: "proofChaptersLabel", label: "Proof: chapters label", rows: 0 },
  { group: "Home", key: "projectsKicker", label: "Systems kicker", rows: 0 },
  { group: "Home", key: "stackKicker", label: "Stack kicker", rows: 0 },
  { group: "Home", key: "writingKicker", label: "Writing kicker", rows: 0 },
  { group: "Home", key: "snippetsKicker", label: "Snippets kicker", rows: 0 },
  { group: "Home", key: "appsKicker", label: "Apps kicker", rows: 0 },
  { group: "Home", key: "stackSubheading", label: "Stack subheading", rows: 2 },
  { group: "Home", key: "snippetsHeading", label: "Snippets heading", rows: 0 },
  { group: "Home", key: "snippetsSubheading", label: "Snippets subheading", rows: 2 },
  { group: "Home", key: "viewAllLabel", label: "View all label", rows: 0 },
  { group: "Home", key: "allSnippetsLabel", label: "All snippets label", rows: 0 },
  { group: "Home", key: "browseWritingLabel", label: "Browse writing label", rows: 0 },
  { group: "Home", key: "browseCoursesLabel", label: "Browse courses label", rows: 0 },
  { group: "Home", key: "latestVideosHeading", label: "Latest videos heading", rows: 0 },
  { group: "Home", key: "watchOnYoutubeLabel", label: "Watch label", rows: 0 },
  { group: "Home", key: "emailMeLabel", label: "Email me label", rows: 0 },
  { group: "Home", key: "resumeLabel", label: "Resume button label", rows: 0 },
  { group: "Home", key: "homeProjectsEmptyText", label: "Projects empty text", rows: 0 },
  { group: "Home", key: "gspaceName", label: "GSpace name", rows: 0 },
  { group: "Home", key: "gspaceDesc", label: "GSpace description", rows: 0 },
  { group: "Home", key: "inkforgeDesc", label: "InkForge description", rows: 0 },
  { group: "Home", key: "gmobilizeName", label: "G Mobilize name", rows: 0 },
  { group: "Home", key: "gmobilizeDesc", label: "G Mobilize description", rows: 0 },
  { group: "Home", key: "gateName", label: "GATE name", rows: 0 },
  { group: "Home", key: "gateDesc", label: "GATE description", rows: 0 },
  { group: "Home", key: "gspaceLogoUrl", label: "GSpace logo URL", rows: 0 },
  { group: "Home", key: "inkforgeLogoUrl", label: "InkForge logo URL", rows: 0 },
  { group: "Home", key: "gmobilizeLogoUrl", label: "G Mobilize logo URL", rows: 0 },
  { group: "Home", key: "gateLogoUrl", label: "GATE logo URL", rows: 0 },
  { group: "Home", key: "appsOrder", label: "Apps order (gate,gspace,inkforge,gmobilize)", rows: 0 },
  { group: "Pages", key: "blogPageHeading", label: "Blog heading", rows: 0 },
  { group: "Pages", key: "blogPageSubheading", label: "Blog subheading", rows: 0 },
  { group: "Pages", key: "blogSearchPlaceholder", label: "Blog search placeholder", rows: 0 },
  { group: "Pages", key: "blogEmptyText", label: "Blog empty text", rows: 0 },
  { group: "Pages", key: "blogNoMatchText", label: "Blog no-match text", rows: 0 },
  { group: "Pages", key: "projectsPageHeading", label: "Projects heading", rows: 0 },
  { group: "Pages", key: "projectsPageSubheading", label: "Projects subheading", rows: 0 },
  { group: "Pages", key: "projectsSearchPlaceholder", label: "Projects search placeholder", rows: 0 },
  { group: "Pages", key: "projectsEmptyText", label: "Projects empty text", rows: 0 },
  { group: "Pages", key: "projectsNoMatchText", label: "Projects no-match text", rows: 0 },
  { group: "Pages", key: "coursesPageHeading", label: "Courses heading", rows: 0 },
  { group: "Pages", key: "coursesPageSubheading", label: "Courses subheading", rows: 0 },
  { group: "Pages", key: "coursesSearchPlaceholder", label: "Courses search placeholder", rows: 0 },
  { group: "Pages", key: "coursesEmptyText", label: "Courses empty text", rows: 0 },
  { group: "Pages", key: "coursesNoMatchText", label: "Courses no-match text", rows: 0 },
  { group: "Pages", key: "snippetsPageHeading", label: "Snippets heading", rows: 0 },
  { group: "Pages", key: "snippetsPageSubheading", label: "Snippets subheading", rows: 0 },
  { group: "Pages", key: "snippetsSearchPlaceholder", label: "Snippets search placeholder", rows: 0 },
  { group: "Pages", key: "snippetsEmptyText", label: "Snippets empty text", rows: 0 },
  { group: "Pages", key: "snippetsEmptySubtext", label: "Snippets empty subtext", rows: 0 },
  { group: "Pages", key: "savedSubheading", label: "Saved subheading", rows: 0 },
  { group: "Pages", key: "savedEmptyText", label: "Saved empty text", rows: 2 },
  { group: "Pages", key: "clearFiltersLabel", label: "Clear filters label", rows: 0 },
  { group: "Pages", key: "retryLabel", label: "Retry label", rows: 0 },
  { group: "Pages", key: "relatedHeading", label: "Related heading", rows: 0 },
  { group: "Pages", key: "tocHeading", label: "Contents heading", rows: 0 },
  { group: "Pages", key: "shareLabel", label: "Share label", rows: 0 },
  { group: "Pages", key: "commentsEmptyText", label: "Comments empty text", rows: 0 },
  { group: "About", key: "aboutHeadingPrefix", label: "Heading prefix (About Me)", rows: 0 },
  { group: "About", key: "experienceHeading", label: "Experience heading", rows: 0 },
  { group: "About", key: "educationHeading", label: "Education heading", rows: 0 },
  { group: "About", key: "certificationsHeading", label: "Certifications heading", rows: 0 },
  { group: "About", key: "achievementsHeading", label: "Achievements heading", rows: 0 },
  { group: "About", key: "connectHeading", label: "Connect heading", rows: 0 },
  { group: "About", key: "philosophyHeading", label: "Philosophy heading", rows: 0 },
  { group: "About", key: "codeReviewsHeading", label: "Code reviews heading", rows: 0 },
  { group: "About", key: "agileHeading", label: "Agile heading", rows: 0 },
  { group: "About", key: "showEducation", label: "Education section", rows: 0 },
  { group: "About", key: "showCertifications", label: "Certifications section", rows: 0 },
  { group: "About", key: "showAchievements", label: "Achievements section", rows: 0 },
  { group: "About", key: "showConnect", label: "Connect section", rows: 0 },
  { group: "About", key: "showPhilosophy", label: "Philosophy section", rows: 0 },
  { group: "About", key: "showAboutStack", label: "Stack strip on About", rows: 0 },
  { group: "About", key: "showAboutSummary", label: "Summary paragraphs", rows: 0 },
  { group: "About", key: "showAboutCarousel", label: "Photo carousel", rows: 0 },
  { group: "About", key: "aboutSectionOrder", label: "Section order (stack,summary,experience,education,certifications,achievements,carousel,connect,philosophy)", rows: 0 },
  { group: "Contact", key: "contactEmailLabel", label: "Email label", rows: 0 },
  { group: "Contact", key: "contactLocationLabel", label: "Location label", rows: 0 },
  { group: "Contact", key: "contactPhoneLabel", label: "Phone label", rows: 0 },
  { group: "Contact", key: "contactConnectHeading", label: "Connect heading", rows: 0 },
  { group: "Contact", key: "contactMessagePlaceholder", label: "Message placeholder", rows: 0 },
  { group: "Contact", key: "contactNamePlaceholder", label: "Name placeholder", rows: 0 },
  { group: "Contact", key: "contactSubjectPlaceholder", label: "Subject placeholder", rows: 0 },
  { group: "Contact", key: "contactStep2Heading", label: "Step-2 heading", rows: 0 },
  { group: "Contact", key: "contactSuccessTitle", label: "Success title", rows: 0 },
  { group: "Contact", key: "contactSuccessText", label: "Success text", rows: 2 },
  { group: "Legal & states", key: "privacyHeading", label: "Privacy heading", rows: 0 },
  { group: "Legal & states", key: "privacyUpdated", label: "Privacy last-updated", rows: 0 },
  { group: "Legal & states", key: "showPrivacy", label: "Privacy page", rows: 0 },
  { group: "Legal & states", key: "legalContactEmail", label: "Legal contact email (blank = profile email)", rows: 0 },
  { group: "Legal & states", key: "errorText", label: "Error page text", rows: 2 },
  { group: "Legal & states", key: "notFoundHeading", label: "404 heading", rows: 0 },
  { group: "Legal & states", key: "notFoundText", label: "404 text", rows: 2 },
  { group: "Legal & states", key: "offlineText", label: "Offline text", rows: 2 },
  { group: "Legal & states", key: "goHomeLabel", label: "Go home label", rows: 0 },
  { group: "Legal & states", key: "tryAgainLabel", label: "Try again label", rows: 0 },
  { group: "Legal & states", key: "savedPagesLabel", label: "Saved pages label", rows: 0 },
  { group: "SEO page titles", key: "blogSeoTitle", label: "Blog SEO title", rows: 0 },
  { group: "SEO page titles", key: "blogSeoDescription", label: "Blog SEO description", rows: 2 },
  { group: "SEO page titles", key: "projectsSeoTitle", label: "Projects SEO title", rows: 0 },
  { group: "SEO page titles", key: "projectsSeoDescription", label: "Projects SEO description", rows: 2 },
  { group: "SEO page titles", key: "coursesSeoTitle", label: "Courses SEO title", rows: 0 },
  { group: "SEO page titles", key: "coursesSeoDescription", label: "Courses SEO description", rows: 2 },
  { group: "SEO page titles", key: "snippetsSeoTitle", label: "Snippets SEO title", rows: 0 },
  { group: "SEO page titles", key: "snippetsSeoDescription", label: "Snippets SEO description", rows: 2 },
  { group: "SEO page titles", key: "aboutSeoTitle", label: "About SEO title", rows: 0 },
  { group: "SEO page titles", key: "aboutSeoDescription", label: "About SEO description", rows: 2 },
  { group: "SEO page titles", key: "contactSeoTitle", label: "Contact SEO title", rows: 0 },
  { group: "SEO page titles", key: "contactSeoDescription", label: "Contact SEO description", rows: 2 },
  { group: "About", key: "experienceItems", label: "Experience items (JSON: title, period, org, bullets[])", rows: 8 },
  { group: "About", key: "educationItems", label: "Education items (JSON: title, org, detail)", rows: 5 },
  { group: "About", key: "achievementItems", label: "Achievement items (JSON: title, subtitle, description, url)", rows: 6 },
  { group: "Legal & states", key: "privacyBody", label: "Privacy body (## = heading, {email} = legal email)", rows: 12 },
  { group: "Legal & states", key: "legalPagesBody", label: "Other legal pages override (JSON map slug → text; blank = built-in)", rows: 6 },
  { group: "Home", key: "projectsSubheading", label: "Projects subheading", rows: 2 },
  { group: "Contact", key: "contactResponseTime", label: "Response time text", rows: 0 },
  { group: "Contact", key: "showContactResponseTime", label: "Response time block", rows: 0 },
  { group: "Contact", key: "showContactResume", label: "Resume block on Contact", rows: 0 },
]

export type SiteSettingKey = keyof typeof SITE_SETTINGS

export const SITE_SETTING_KEYS = Object.keys(SITE_SETTINGS) as SiteSettingKey[]

/** Settings UI key -> Profile column. */
export const PROFILE_FIELD_MAP: Record<string, string> = {
  name: 'name',
  shortname: 'shortname',
  occupation: 'occupation',
  company: 'company',
  email: 'email',
  phone: 'phone',
  location: 'location',
  bio: 'bio',
  tagline: 'tagline',
  avatarUrl: 'avatar',
  resumeUrl: 'resumeUrl',
  githubUrl: 'github',
  linkedinUrl: 'linkedin',
  twitterUrl: 'twitter',
  websiteUrl: 'website',
  youtube: 'youtube',
  spotify: 'spotify',
  codechef: 'codechef',
  leetcode: 'leetcode',
  skills: 'skills',
  certifications: 'certifications',
  carouselImages: 'carouselImages',
  codeReviewPhilosophy: 'codeReviewPhilosophy',
  agileExperience: 'agileExperience',
  heroTypingLines: 'typingLines',
  chatBotEnabled: 'chatBotEnabled',
}

/** Profile-mapped keys an anonymous visitor may read (phone excluded). */
export const PUBLIC_PROFILE_KEYS = new Set(
  Object.keys(PROFILE_FIELD_MAP).filter((k) => k !== 'phone')
)

export function settingDefault(key: SiteSettingKey): boolean | string | number {
  return SITE_SETTINGS[key].default
}

/** Coerce/validate one incoming value; undefined = reject the key. */
export function coerceSetting(key: string, value: unknown): boolean | string | number | undefined {
  // hasOwn: 'constructor'/'toString' resolve through the prototype and
  // would be coerced/stored as if they were registry keys.
  if (!Object.hasOwn(SITE_SETTINGS, key)) return undefined
  const def = (SITE_SETTINGS as Record<string, SettingDef>)[key]
  if (!def) return undefined
  if (def.type === 'json') return undefined // route-validated (musicPlaylist)
  if (def.type === 'boolean') return typeof value === 'boolean' ? value : undefined
  if (def.type === 'number') {
    // Number(null)/Number('')/Number(true)/Number([5]) all coerce to a
    // plausible number — a malformed save silently became 0/1/5.
    const num =
      typeof value === 'number'
        ? value
        : typeof value === 'string' && value.trim()
          ? Number(value)
          : NaN
    if (!Number.isFinite(num)) return undefined
    return Math.min(def.max ?? num, Math.max(def.min ?? num, num))
  }
  if (typeof value !== 'string') return undefined
  const trimmed = value.slice(0, def.maxLength ?? 2000).replace(/[\uD800-\uDBFF]$/, '')
  if (def.type === 'enum') return def.options?.includes(trimmed) ? trimmed : undefined
  // URL/colour keys: an unsafe value is rejected, not stored — it would
  // otherwise render as a public href / CSS var for every visitor.
  if (trimmed && (key === 'heroBackgroundPhotoUrl' || key === 'heroBackgroundGifUrl') && !safeMediaSrc(trimmed)) return undefined
  if (trimmed && URL_SETTING_KEYS.has(key) && !safeHref(trimmed)) return undefined
  if (trimmed && EMAIL_SETTING_KEYS.has(key) && !isPlainEmail(trimmed)) return undefined
  if (trimmed && COLOR_SETTING_KEYS.has(key) && !HEX_COLOR.test(trimmed)) return undefined
  return trimmed
}

/**
 * Known stale sample values (2026-12-31): seeded/demo copy that sat in
 * the live Profile row while these keys were stored-only. When the
 * registry made them effective they suddenly went live ("Full Stack
 * Developer" hero, red primary, snack-logo avatar). Exact matches are
 * treated as unset everywhere settings resolve, so registry defaults
 * (Backend SDE / soft-green) apply with no DB write and no data loss.
 * The admin can still deliberately use any of these values: PUT
 * /api/settings records a `<key>__confirmed` marker in the blob when
 * the admin saves that exact value, and resolution then keeps it.
 * Saving any other value clears the marker. Markers never leave the
 * server in API responses.
 */
export const STALE_SAMPLE_VALUES: Record<string, readonly string[]> = {
  title: ['Full Stack Developer'],
  description: [
    'Hi, Amigos My Boyes',
    // Pre-merge hero line: superseded by the one sharp line above
    // unless the admin deliberately re-saves it (confirmed marker).
    "I build APIs and services that stay up when traffic doesn't stay down — microservices, data and messaging, designed for failure.",
  ],
  primaryColor: ['#f73b3b'],
  accentColor: ['#ededed'],
  fontFamily: ['Inter'],
  heroTypingLines: ['["Full Stack Developer","Problem Solver","FDE","SDE"]'],
  avatarUrl: [
    'https://images.seeklogo.com/logo-png/48/1/gokul-snacks-logo-png_seeklogo-482082.png',
  ],
}

export const CONFIRMED_SUFFIX = '__confirmed'

/** Registry keys rendered as public hrefs/srcs — safeHref or unset. */
export const URL_SETTING_KEYS = new Set([
  'heroCtaUrl', 'heroSecondaryCtaUrl', 'heroBackgroundVideoUrl', 'gspaceUrl', 'markdownStudioUrl', 'gmobilizeUrl', 'gateUrl', 'gspaceVideoUrl', 'inkforgeVideoUrl', 'gmobilizeVideoUrl', 'gateVideoUrl',
  'siteUrl', 'ogImage', 'favicon', 'announcementUrl', 'musicUrl', 'logoUrl',
  'gspaceLogoUrl', 'inkforgeLogoUrl', 'gmobilizeLogoUrl', 'gateLogoUrl',
  // Profile-column keys merged into the same record:
  'avatarUrl', 'resumeUrl', 'githubUrl', 'linkedinUrl', 'twitterUrl',
  'websiteUrl', 'youtube', 'spotify', 'codechef', 'leetcode',
])

/** Email keys rendered into mailto: hrefs — plain address or unset. */
export const EMAIL_SETTING_KEYS = new Set(['email', 'contactEmail', 'legalContactEmail'])

export function isPlainEmail(value: unknown): boolean {
  return typeof value === 'string' && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(value.trim())
}

/** Registry keys injected as CSS colours — hex or unset. */
export const COLOR_SETTING_KEYS = new Set([
  'primaryColor', 'accentColor', 'pwaThemeColor', 'pwaBackgroundColor',
])

const HEX_COLOR = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i

/** Stored URL/colour values that are unsafe read as unset (defaults apply). */
function isUnsafeSettingValue(key: string, value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false
  if ((key === 'heroBackgroundPhotoUrl' || key === 'heroBackgroundGifUrl')) return !safeMediaSrc(value)
  if (URL_SETTING_KEYS.has(key)) return !safeHref(value)
  if (EMAIL_SETTING_KEYS.has(key)) return !isPlainEmail(value)
  if (COLOR_SETTING_KEYS.has(key)) return !HEX_COLOR.test(value.trim())
  return false
}

export function isStaleSampleValue(key: string, value: unknown): boolean {
  const samples = Object.hasOwn(STALE_SAMPLE_VALUES, key) ? STALE_SAMPLE_VALUES[key] : undefined
  if (!samples || typeof value !== 'string') return false
  const norm = (v: string) => v.trim().toLowerCase()
  return samples.some((sample) => norm(sample) === norm(value))
}

/**
 * Copy of `record` with unconfirmed stale sample values removed.
 * Confirmation markers are stripped unless keepMarkers (server-internal
 * records that stringSetting / the next PUT still need to consult).
 */
export function resolveStaleSamples(
  record: Record<string, unknown>,
  keepMarkers = false
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(record)) {
    if (key.endsWith(CONFIRMED_SUFFIX)) {
      if (keepMarkers) out[key] = value
      continue
    }
    if (isStaleSampleValue(key, value) && record[`${key}${CONFIRMED_SUFFIX}`] !== true) {
      continue
    }
    // Covers values stored before coerceSetting validated them (and
    // profile-column URLs, which bypass coerceSetting entirely).
    if (isUnsafeSettingValue(key, value)) continue
    out[key] = value
  }
  return out
}

/** Typed readers over a raw settings record, with registry defaults. */
export function boolSetting(
  settings: Record<string, unknown>,
  key: SiteSettingKey
): boolean {
  const v = settings[key]
  return typeof v === 'boolean' ? v : (SITE_SETTINGS[key].default as boolean)
}

export function stringSetting(
  settings: Record<string, unknown>,
  key: SiteSettingKey
): string {
  const v = settings[key]
  if (typeof v !== 'string' || !v.trim()) return SITE_SETTINGS[key].default as string
  if (isStaleSampleValue(key, v) && settings[`${key}${CONFIRMED_SUFFIX}`] !== true) {
    return SITE_SETTINGS[key].default as string
  }
  if (isUnsafeSettingValue(key, v)) return SITE_SETTINGS[key].default as string
  // Stored enum values bypass coerceSetting (legacy/direct DB writes):
  // an unknown chatModel/font/layout must read as the default, not be
  // handed to Gemini/CSS as-is.
  const def = SITE_SETTINGS[key] as SettingDef
  if (def.type === 'enum' && def.options && !def.options.includes(v)) {
    return def.default as string
  }
  // Stored values bypass coerceSetting (legacy/direct DB writes): cap
  // to the registry length so e.g. an oversized chatSystemPromptExtra
  // cannot blow up every chat prompt.
  return v.slice(0, def.maxLength ?? 2000).replace(/[\uD800-\uDBFF]$/, '')
}

export function numberSetting(
  settings: Record<string, unknown>,
  key: SiteSettingKey
): number {
  const v = settings[key]
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    return SITE_SETTINGS[key].default as number
  }
  // Clamp to the registry range: a stored chatMatchCount of 1e9 would
  // otherwise ask the vector RPC for a billion rows on every chat.
  const def = SITE_SETTINGS[key] as SettingDef
  return Math.min(def.max ?? v, Math.max(def.min ?? v, v))
}
