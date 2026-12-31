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
  description: s(''),
  heroGreeting: s("Hi, I'm"),
  heroBadge: s('Java · Spring Boot · Distributed systems'),
  heroCtaText: s('Get in Touch'),
  heroCtaUrl: s('/contact'),
  heroSecondaryCtaText: s('View systems'),
  heroSecondaryCtaUrl: s('/projects'),
  showHero: b(true),
  showHeroSocials: b(true),
  showResumeButton: b(true),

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

  // ── Appearance / themes ──────────────────────────────────────────
  primaryColor: s('#4caf7d'),
  accentColor: s('#7fc8a9'),
  fontFamily: e('geist', ['geist', 'inter', 'system', 'serif', 'mono']),
  layoutStyle: e('modern', ['modern', 'compact', 'wide']),
  defaultTheme: e('dark', ['dark', 'light', 'system']),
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

  // ── Chrome / widgets ─────────────────────────────────────────────
  showSearch: b(true),
  showNotifications: b(true),
  showVisitorSettingsButton: b(true),
  showBackToTop: b(true),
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
  showReadingProgress: b(true),
  showViewCounter: b(true),
  enableAutoEmbeds: b(true),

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
  const def = (SITE_SETTINGS as Record<string, SettingDef>)[key]
  if (!def) return undefined
  if (def.type === 'json') return undefined // route-validated (musicPlaylist)
  if (def.type === 'boolean') return typeof value === 'boolean' ? value : undefined
  if (def.type === 'number') {
    const num = typeof value === 'number' ? value : Number(value)
    if (!Number.isFinite(num)) return undefined
    return Math.min(def.max ?? num, Math.max(def.min ?? num, num))
  }
  if (typeof value !== 'string') return undefined
  const trimmed = value.slice(0, def.maxLength ?? 2000)
  if (def.type === 'enum') return def.options?.includes(trimmed) ? trimmed : undefined
  return trimmed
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
  return typeof v === 'string' && v.trim() ? v : (SITE_SETTINGS[key].default as string)
}

export function numberSetting(
  settings: Record<string, unknown>,
  key: SiteSettingKey
): number {
  const v = settings[key]
  return typeof v === 'number' && Number.isFinite(v)
    ? v
    : (SITE_SETTINGS[key].default as number)
}
