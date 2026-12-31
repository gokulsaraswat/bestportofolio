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

  // ── Backup defaults (used when no entities are picked) ───────────
  backupIncludeUsers: b(true, false),
  backupIncludeMessages: b(true, false),
} as const satisfies Record<string, SettingDef>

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
  'heroCtaUrl', 'heroSecondaryCtaUrl', 'heroBackgroundVideoUrl', 'gspaceUrl', 'markdownStudioUrl', 'gmobilizeUrl', 'gspaceVideoUrl', 'inkforgeVideoUrl', 'gmobilizeVideoUrl',
  'siteUrl', 'ogImage', 'favicon', 'announcementUrl', 'musicUrl',
  // Profile-column keys merged into the same record:
  'avatarUrl', 'resumeUrl', 'githubUrl', 'linkedinUrl', 'twitterUrl',
  'websiteUrl', 'youtube', 'spotify', 'codechef', 'leetcode',
])

/** Email keys rendered into mailto: hrefs — plain address or unset. */
export const EMAIL_SETTING_KEYS = new Set(['email', 'contactEmail'])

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
