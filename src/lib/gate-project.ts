/**
 * GATE 2027 CS + DA — a real, built-in portfolio project (Ft,
 * 2027-01-01), shown like InkForge/GSpace until a DB row exists.
 *
 * Non-destructive by design: nothing is written to Postgres/Supabase
 * from here. The public projects API merges this entry in only when
 * no DB project already uses the slug, so the moment the row is
 * created (admin Projects → "Import GATE 2027", or `npm run db:seed`
 * create-only upsert) the admin-edited DB row wins everywhere and
 * this file becomes just the seed source. Media (banner photo,
 * screenshots/GIFs, video), links, stack, copy — all editable A–Z
 * in the admin project editor with live preview once imported; the
 * home/footer app card is editable in Settings (gate* keys).
 *
 * The live GATE app is the shared Muse Space `gate-2027-cs-da`
 * (hosted by Quinxot Aert). No public URL is invented here: the
 * demo link is this portfolio detail page, and the live Space URL
 * goes in admin (project Website / Settings → GATE URL) when Ft
 * pastes it. The Space's own data is never touched from here.
 */

export const GATE_SLUG = 'gate-2027-cs-da'
export const GATE_DEMO_PATH = `/projects/${GATE_SLUG}`

const img = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`

export interface BuiltInProject {
  id: string; title: string; slug: string; shortDesc: string; description: string
  banner: string; website: string; downloadLink: string; repository: string
  stack: string; screenshots: string; role: string; process: string; results: string
  architectureDiagramUrl: string; dbSchemaUrl: string; adrContent: string
  cicdSnippet: string; iacSnippet: string; observabilityUrl: string
  testCoverageUrl: string; performanceMetrics: string; securityImplementation: string
  swaggerUrl: string; terminalSessionUrl: string; behindTheScenes: string
  videoUrl: string; featured: boolean; complexity: number
  createdAt: string; updatedAt: string
  contributors: string; showTeam: boolean; embeds: string
  architectureDiagrams: string
  /** Shown on card + detail; DB rows carry these in role/description. */
  writer: string; tags: string
  isBuiltIn: true
}

export const GATE_PROJECT: BuiltInProject = {
  id: 'built-in-gate-2027-cs-da',
  title: 'GATE 2027 CS + DA',
  slug: GATE_SLUG,
  shortDesc: 'A personal GATE prep system — syllabus tracker, PYQ/test attempts, progress and settings in one calm, glass, phone-first app.',
  description: [
    '## GATE 2027 CS + DA — prep, tracked properly',
    '',
    'A personal study system for GATE 2027 (Computer Science + Data Science & AI), built and iterated as a shared Muse Space (`gate-2027-cs-da`, hosted by Quinxot Aert) and showcased here as a portfolio project.',
    '',
    '### Features',
    '',
    '- **Syllabus tracker** — subjects and topics for CS + DA with per-topic progress, so "what is left" is always one glance away.',
    '- **Tests & PYQs** — level attempts and full-paper attempts with saved state; an in-progress paper survives leaving and coming back.',
    '- **Progress that stays honest** — attempts, completion and continue-where-you-left-off, preserved across iterations; nothing resets silently.',
    '- **Settings A–Z** — appearance (dark, glass, accent), navigation order and renames, and display customisation, all saved per device.',
    '- **Phone, tablet, laptop** — one responsive flow per device: thumb-first bottom navigation on phone, balanced rails on tablet, full workspace on laptop.',
    '- **Calm design** — dark-main soft-green, glass only on navigation/overlays, icon-first controls with micro-labels, one-line filter rows.',
    '',
    '### Links',
    '',
    `- **Demo / showcase:** [${GATE_DEMO_PATH}](${GATE_DEMO_PATH}) (this page)`,
    '- **Live app:** the shared GATE 2027 CS + DA Space (link appears here when set).',
  ].join('\n'),
  banner: img('photo-1434030216411-0b793f4b4173'),
  // Live Space URL is admin-editable; never invent one here.
  website: '',
  downloadLink: GATE_DEMO_PATH,
  repository: '',
  stack: JSON.stringify(['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Supabase', 'Vercel', 'PWA', 'Gemini AI']),
  screenshots: JSON.stringify([
    img('photo-1456513080510-7bf3a84b82f8'),
    img('photo-1509228468518-180dd4864904'),
    img('photo-1516321318423-f06f85e504b3'),
  ]),
  role: 'Personal · Writer & builder — Gokul Saraswat',
  process: [
    '1. Numbered screens/parts first — take / don\'t-take decisions before any edit.',
    '2. UI-only iterations (design, then phone/tablet/laptop), preserving every feature, setting and saved attempt.',
    '3. Verify each pass live on every tab and device size before calling it done.',
  ].join('\n'),
  results: 'Live shared Space used for daily GATE 2027 CS + DA preparation; tracker, tests, settings and progress preserved across design iterations.',
  architectureDiagramUrl: '',
  dbSchemaUrl: '',
  adrContent: [
    '## How it is built',
    '',
    '- **One shared Space, iterated in place** — numbered take / don\'t-take decisions first, then UI-only passes (design, then phone / tablet / laptop), preserving every feature, setting and saved attempt.',
    '- **Device-local state** — settings, navigation order/renames, syllabus progress and test attempts persist per device; nothing resets silently across iterations.',
    '- **Responsive by device, not by shrink** — thumb-first bottom navigation on phone, balanced rail on tablet, full workspace on laptop; glass only on navigation/overlays, calm solid content.',
    '- **This portfolio entry is non-destructive** — the card/detail/home app card link to the Space and never modify its data; the live Space URL is set from the portfolio admin.',
  ].join('\n'),
  cicdSnippet: '',
  iacSnippet: '',
  observabilityUrl: '',
  testCoverageUrl: '',
  performanceMetrics: [
    '- **Preservation-first QA** — every pass re-checks all tabs and device sizes; saved settings, custom navigation, level attempts and the in-progress paper attempt must survive.',
    '- **Honest progress** — completion, attempts and continue-where-you-left-off always reflect saved state, never a reset or a placeholder.',
  ].join('\n'),
  securityImplementation: '',
  swaggerUrl: '',
  terminalSessionUrl: '',
  behindTheScenes: 'Built inside the shared GATE 2027 CS + DA Space; this portfolio entry links to it and never modifies its data.',
  videoUrl: '',
  featured: true,
  complexity: 4,
  createdAt: '2026-12-26T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
  contributors: JSON.stringify([{ name: 'Gokul Saraswat', role: 'Writer & builder' }]),
  showTeam: true,
  embeds: '[]',
  architectureDiagrams: '[]',
  writer: 'Gokul Saraswat',
  tags: 'GATE,CS,DA,EdTech,PWA,Responsive,Glass UI',
  isBuiltIn: true,
}

/** Plain-text knowledge for the chatbot/RAG (Gemini + Supabase). */
export const GATE_KNOWLEDGE = [
  'GATE 2027 CS + DA is one of Gokul Saraswat\'s personal projects, showcased on his portfolio like InkForge (Markdown Studio), GSpace and G Mobilize.',
  'It is a GATE 2027 preparation system for Computer Science (CS) and Data Science & AI (DA): syllabus/subject/topic tracker with progress, PYQ and test attempts (level attempts and full-paper attempts with saved in-progress state), continue-where-you-left-off, and A-Z settings/customisation (dark glass appearance, accent, navigation order and renames).',
  'Design: dark-main soft-green, glass only on navigation/overlays, icon-first controls, responsive phone/tablet/laptop flows. Writer and builder: Gokul Saraswat. Type: Personal project.',
  'Tech stack: Next.js, React, TypeScript, Tailwind CSS, Supabase, Vercel, PWA, Gemini AI.',
  `Portfolio demo/showcase page: ${GATE_DEMO_PATH}. The live app is the shared GATE 2027 CS + DA Muse Space (slug gate-2027-cs-da, hosted by Quinxot Aert); its link is set from the portfolio admin.`,
].join('\n')

/**
 * Public list merge: real DB rows unchanged and first-class; the
 * built-in GATE entry is added only when no row uses its slug.
 */
export function mergeGateProject<T extends { slug: string }>(real: readonly T[]): (T | BuiltInProject)[] {
  return real.some((p) => p.slug === GATE_SLUG) ? [...real] : [GATE_PROJECT, ...real]
}

export function findGateProject(slug: string): BuiltInProject | undefined {
  return slug === GATE_SLUG ? GATE_PROJECT : undefined
}

/** Payload for admin import / seed: DB columns only, no built-in flags. */
export function gateProjectDbPayload(): Record<string, unknown> {
  const { id: _id, createdAt: _c, updatedAt: _u, writer: _w, tags: _t, isBuiltIn: _b, ...rest } = GATE_PROJECT
  return rest
}
