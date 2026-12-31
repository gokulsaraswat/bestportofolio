/**
 * Sample/fake content (Ft, 2026-12-31): a little placeholder content so
 * the look of blog/projects/courses/snippets can be judged before real
 * content lands. Static code only — nothing is written to the prod DB.
 * Every entry is flagged `isSample: true` and titled/excerpted as a
 * sample; admin hides all of it with the showSampleContent setting.
 * Real DB rows always win: mergeSample() drops a sample whose slug a
 * real row already uses.
 */

const img = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1200&q=80`

export interface SampleBlog {
  id: string; title: string; slug: string; excerpt: string; content: string
  coverImage: string; tags: string; category: string; type: string
  embedUrl: string; embeds: string; behindTheScenes: string
  published: boolean; createdAt: string; writtenBy: string; acceptedBy: string
  resourceLinks: string; isSample: true
}

export const SAMPLE_BLOGS: SampleBlog[] = [
  {
    id: 'sample-blog-1', slug: 'sample-designing-apis-that-fail-well',
    title: 'Sample: Designing APIs that fail well',
    excerpt: 'Sample post — timeouts, retries with backoff, idempotency keys and circuit breakers, the boring parts that keep services up.',
    content: '## Sample post\n\nThis is placeholder content so the blog layout can be judged. Replace it from /admin → Blogs, or hide all samples in Settings → Features.\n\n### The short version\n\n- Every outbound call gets a timeout.\n- Retries use exponential backoff with jitter, and only for idempotent operations.\n- A circuit breaker stops a slow dependency from taking the whole service down.\n\n```java\n@CircuitBreaker(name = "payments", fallbackMethod = "queued")\npublic Receipt charge(Order order) { /* ... */ }\n```',
    coverImage: img('photo-1558494949-ef010cbdcc31'), tags: 'Java,Spring Boot,Resilience',
    category: 'Backend', type: 'article', embedUrl: '', embeds: '', behindTheScenes: '',
    published: true, createdAt: '2026-12-20T00:00:00.000Z', writtenBy: 'Sample', acceptedBy: '',
    resourceLinks: '[]', isSample: true,
  },
  {
    id: 'sample-blog-2', slug: 'sample-kafka-exactly-once-myth',
    title: 'Sample: Kafka and the exactly-once myth',
    excerpt: 'Sample post — at-least-once delivery plus idempotent consumers beats chasing exactly-once across systems.',
    content: '## Sample post\n\nPlaceholder content for layout review.\n\nKafka can give exactly-once inside Kafka. The moment your consumer writes to a database, you own the deduplication: store the event id with the write, in the same transaction.',
    coverImage: img('photo-1451187580459-43490279c0fa'), tags: 'Kafka,Microservices',
    category: 'System Design', type: 'article', embedUrl: '', embeds: '', behindTheScenes: '',
    published: true, createdAt: '2026-12-15T00:00:00.000Z', writtenBy: 'Sample', acceptedBy: '',
    resourceLinks: '[]', isSample: true,
  },
  {
    id: 'sample-blog-3', slug: 'sample-redis-caching-patterns',
    title: 'Sample: Redis caching patterns that do not bite',
    excerpt: 'Sample post — cache-aside, TTL jitter, stampede protection and when not to cache at all.',
    content: '## Sample post\n\nPlaceholder content for layout review.\n\nCache-aside with TTL jitter is the default. Add a short lock or stale-while-revalidate on hot keys so a cold cache does not stampede the database.',
    coverImage: img('photo-1551288049-bebda4e38f71'), tags: 'Redis,Performance',
    category: 'Backend', type: 'article', embedUrl: '', embeds: '', behindTheScenes: '',
    published: true, createdAt: '2026-12-10T00:00:00.000Z', writtenBy: 'Sample', acceptedBy: '',
    resourceLinks: '[]', isSample: true,
  },
  {
    id: 'sample-blog-4', slug: 'sample-kubernetes-readiness-probes',
    title: 'Sample: Readiness probes are a contract',
    excerpt: 'Sample post — liveness vs readiness, and why your probe should not check the database.',
    content: '## Sample post\n\nPlaceholder content for layout review.\n\nLiveness answers "is the process wedged?". Readiness answers "should traffic come here?". Mixing them turns a database blip into a restart loop.',
    coverImage: img('photo-1518770660439-4636190af475'), tags: 'Kubernetes,DevOps',
    category: 'DevOps', type: 'article', embedUrl: '', embeds: '', behindTheScenes: '',
    published: true, createdAt: '2026-12-05T00:00:00.000Z', writtenBy: 'Sample', acceptedBy: '',
    resourceLinks: '[]', isSample: true,
  },
]

export interface SampleProject {
  id: string; title: string; slug: string; shortDesc: string; description: string
  banner: string; website: string; downloadLink: string; repository: string
  stack: string; videoUrl: string; featured: boolean; createdAt: string
  role: string; results: string; complexity: number; screenshots: string
  process: string; architectureDiagramUrl: string; dbSchemaUrl: string
  adrContent: string; cicdSnippet: string; iacSnippet: string
  observabilityUrl: string; testCoverageUrl: string; performanceMetrics: string
  securityImplementation: string; swaggerUrl: string; terminalSessionUrl: string
  behindTheScenes: string; embeds: string; contributors: string
  showTeam: boolean; architectureDiagrams: string; isSample: true
}

const projectBase = {
  website: '', downloadLink: '', repository: '', videoUrl: '', screenshots: '[]',
  architectureDiagramUrl: '', dbSchemaUrl: '', adrContent: '', cicdSnippet: '',
  iacSnippet: '', observabilityUrl: '', testCoverageUrl: '', performanceMetrics: '',
  securityImplementation: '', swaggerUrl: '', terminalSessionUrl: '',
  behindTheScenes: '', embeds: '', contributors: '[]', showTeam: false,
  architectureDiagrams: '[]', isSample: true as const,
}

export const SAMPLE_PROJECTS: SampleProject[] = [
  {
    ...projectBase, id: 'sample-project-1', slug: 'sample-payment-gateway',
    title: 'Sample: Payment Gateway Service',
    shortDesc: 'Sample project — idempotent payment APIs with retries, outbox events and reconciliation.',
    description: '## Sample project\n\nPlaceholder so the projects layout can be judged. A payment service sketch: idempotency keys on every write, transactional outbox to Kafka, and a nightly reconciliation job.',
    banner: img('photo-1556742049-0cfed4f6a45d'), featured: true,
    createdAt: '2026-12-18T00:00:00.000Z', role: 'Backend', complexity: 4,
    results: 'Sample result line — replace with real numbers.',
    process: 'Sample process notes.',
    stack: JSON.stringify(['Java', 'Spring Boot', 'Kafka', 'PostgreSQL', 'Redis', 'Docker']),
  },
  {
    ...projectBase, id: 'sample-project-2', slug: 'sample-notification-platform',
    title: 'Sample: Notification Platform',
    shortDesc: 'Sample project — multi-channel notifications (email/SMS/push) with per-user rate limits.',
    description: '## Sample project\n\nPlaceholder so the projects layout can be judged. Fan-out workers, template rendering, and delivery receipts per channel.',
    banner: img('photo-1512941937669-90a1b58e7e9c'), featured: true,
    createdAt: '2026-12-12T00:00:00.000Z', role: 'Backend', complexity: 3,
    results: 'Sample result line — replace with real numbers.',
    process: 'Sample process notes.',
    stack: JSON.stringify(['Java', 'Spring Boot', 'Redis', 'Kubernetes', 'Grafana']),
  },
  {
    ...projectBase, id: 'sample-project-3', slug: 'sample-url-shortener',
    title: 'Sample: URL Shortener at Scale',
    shortDesc: 'Sample project — the classic system-design build: base62 ids, hot-link caching, click analytics.',
    description: '## Sample project\n\nPlaceholder so the projects layout can be judged. Read-heavy design with Redis in front of PostgreSQL and async click aggregation.',
    banner: img('photo-1461749280684-dccba630e2f6'), featured: false,
    createdAt: '2026-12-08T00:00:00.000Z', role: 'Backend', complexity: 2,
    results: 'Sample result line — replace with real numbers.',
    process: 'Sample process notes.',
    stack: JSON.stringify(['Java', 'Spring Boot', 'PostgreSQL', 'Redis', 'Nginx']),
  },
]

export interface SampleChapter {
  id: string; title: string; slug: string; content: string; order: number
  sectionName: string; parentId: string | null; chapterType: string
}

export interface SampleCourse {
  id: string; title: string; slug: string; description: string; banner: string
  embeds: string; chapters: SampleChapter[]; _count: { chapters: number }
  isSample: true
}

const chapter = (
  course: string, n: number, title: string, sectionName: string, body: string,
): SampleChapter => ({
  id: `sample-${course}-ch-${n}`, slug: `sample-${course}-chapter-${n}`,
  title, sectionName, order: n, parentId: null, chapterType: 'content',
  content: `## ${title}\n\n![${sectionName}](${img('photo-1504384308090-c894fdcc538d')})\n\n${body}\n\n_Sample chapter — replace with real course content from /admin → Courses._`,
})

export const SAMPLE_COURSES: SampleCourse[] = [
  {
    id: 'sample-course-1', slug: 'sample-system-design',
    title: 'Sample: System Design for Backend Engineers',
    description: 'Sample course — scaling, caching, queues and data modelling, chapter by chapter with diagrams.',
    banner: img('photo-1451187580459-43490279c0fa'), embeds: '', isSample: true,
    chapters: [
      chapter('sd', 1, 'How to approach a design problem', 'Foundations', 'Requirements first, numbers second, boxes last. Estimate QPS and storage before drawing anything.'),
      chapter('sd', 2, 'Load balancing and stateless services', 'Scaling', 'Keep services stateless, push state to shared stores, and let the load balancer do boring, predictable work.'),
      chapter('sd', 3, 'Caching: Redis patterns', 'Scaling', 'Cache-aside, write-through, TTL jitter and stampede protection — and the invalidation problem you actually have.'),
      chapter('sd', 4, 'Queues and async processing', 'Data', 'Kafka vs a task queue, ordering guarantees, and designing consumers to be idempotent.'),
      chapter('sd', 5, 'Database scaling: replicas, sharding, partitioning', 'Data', 'Read replicas first; shard only when one primary truly cannot keep up, and pick the shard key like it matters — it does.'),
      chapter('sd', 6, 'Designing a URL shortener', 'Case studies', 'The classic: id generation, hot reads, analytics without slowing redirects.'),
      chapter('sd', 7, 'Designing a notification system', 'Case studies', 'Fan-out, per-channel workers, rate limits and delivery receipts.'),
      chapter('sd', 8, 'Designing a payment system', 'Case studies', 'Idempotency, double-entry thinking, outbox events and reconciliation.'),
    ],
    _count: { chapters: 8 },
  },
  {
    id: 'sample-course-2', slug: 'sample-spring-boot-production',
    title: 'Sample: Spring Boot in Production',
    description: 'Sample course — configuration, observability, resilience and deployment for real services.',
    banner: img('photo-1555066931-4365d14bab8c'), embeds: '', isSample: true,
    chapters: [
      chapter('sb', 1, 'Configuration without tears', 'Foundations', 'Profiles, externalised config and secrets that never touch git.'),
      chapter('sb', 2, 'Actuator, metrics and tracing', 'Observability', 'Health groups, Prometheus metrics and traces that answer "where did the time go?".'),
      chapter('sb', 3, 'Resilience: timeouts, retries, breakers', 'Resilience', 'Resilience4j patterns with sane defaults and honest fallbacks.'),
      chapter('sb', 4, 'Shipping to Kubernetes', 'Deployment', 'Probes, resource limits, rolling updates and rollback discipline.'),
    ],
    _count: { chapters: 4 },
  },
  {
    id: 'sample-course-3', slug: 'sample-kafka-deep-dive',
    title: 'Sample: Kafka Deep Dive',
    description: 'Sample course — partitions, consumer groups, exactly-once semantics and schema evolution.',
    banner: img('photo-1518770660439-4636190af475'), embeds: '', isSample: true,
    chapters: [
      chapter('kf', 1, 'Topics, partitions and keys', 'Foundations', 'Partitioning is ordering plus parallelism; the key decides both.'),
      chapter('kf', 2, 'Consumer groups and rebalancing', 'Consumers', 'Offsets, commits and why rebalances hurt — and how to make them boring.'),
      chapter('kf', 3, 'Idempotent producers and transactions', 'Semantics', 'What exactly-once covers inside Kafka, and what your database still owes you.'),
      chapter('kf', 4, 'Schema evolution without downtime', 'Semantics', 'Backward/forward compatibility and a registry that enforces it.'),
    ],
    _count: { chapters: 4 },
  },
]

export interface SampleSnippet {
  id: string; title: string; slug: string; description: string; type: string
  language: string; tags: string; category: string; content: string; tabs: string
  comment: string; demoType: string; demoUrl: string; demoOutput: string
  published: boolean; includeInRag: boolean; createdAt: string; updatedAt: string
  embeds: string; isSample: true
}

const snippetBase = {
  tabs: '[]', comment: '', demoType: '', demoUrl: '', demoOutput: '',
  published: true, includeInRag: false, embeds: '', isSample: true as const,
  updatedAt: '2026-12-01T00:00:00.000Z',
}

export const SAMPLE_SNIPPETS: SampleSnippet[] = [
  {
    ...snippetBase, id: 'sample-snippet-1', slug: 'sample-idempotency-key-filter',
    title: 'Sample: Idempotency-key filter (Spring)',
    description: 'Sample snippet — store the first response per idempotency key and replay it on retries.',
    type: 'code', language: 'java', tags: 'spring,idempotency,api', category: 'Backend',
    createdAt: '2026-12-16T00:00:00.000Z',
    content: '// Sample snippet\n@Component\npublic class IdempotencyFilter extends OncePerRequestFilter {\n  // 1. Read Idempotency-Key header\n  // 2. If seen, replay the stored response\n  // 3. Else execute, store response with TTL\n}',
  },
  {
    ...snippetBase, id: 'sample-snippet-2', slug: 'sample-rate-limiter-hld',
    title: 'Sample: Rate limiter — HLD sketch',
    description: 'Sample snippet — token bucket in Redis, per-user and per-IP limits, 429 contract.',
    type: 'hld', language: 'markdown', tags: 'redis,rate-limit,system-design', category: 'System Design',
    createdAt: '2026-12-11T00:00:00.000Z',
    content: '# Sample HLD\n\nClient -> API gateway (token bucket in Redis) -> services\n\n- Lua script for atomic refill + consume\n- Headers: X-RateLimit-Remaining, Retry-After',
  },
  {
    ...snippetBase, id: 'sample-snippet-3', slug: 'sample-kafka-consumer-config',
    title: 'Sample: Kafka consumer config that survives rebalances',
    description: 'Sample snippet — manual commits, max poll records and cooperative rebalancing.',
    type: 'code', language: 'yaml', tags: 'kafka,consumer', category: 'Backend',
    createdAt: '2026-12-06T00:00:00.000Z',
    content: '# Sample snippet\nspring:\n  kafka:\n    consumer:\n      enable-auto-commit: false\n      max-poll-records: 100\n      properties:\n        partition.assignment.strategy: cooperative-sticky',
  },
  {
    ...snippetBase, id: 'sample-snippet-4', slug: 'sample-outbox-table-design',
    title: 'Sample: Transactional outbox table',
    description: 'Sample snippet — outbox schema + relay polling query with SKIP LOCKED.',
    type: 'db-design', language: 'sql', tags: 'postgres,outbox,kafka', category: 'Database',
    createdAt: '2026-12-02T00:00:00.000Z',
    content: '-- Sample snippet\nCREATE TABLE outbox (\n  id uuid PRIMARY KEY,\n  aggregate_id text NOT NULL,\n  event_type text NOT NULL,\n  payload jsonb NOT NULL,\n  created_at timestamptz DEFAULT now(),\n  published_at timestamptz\n);',
  },
]

/**
 * Real rows first (unchanged), samples appended only when enabled and
 * no real row already uses the sample's slug.
 */
export function mergeSample<T extends { slug: string }, S extends { slug: string }>(
  real: readonly T[], samples: readonly S[], enabled: boolean,
): (T | S)[] {
  if (!enabled) return [...real]
  const taken = new Set(real.map((r) => r.slug))
  return [...real, ...samples.filter((s) => !taken.has(s.slug))]
}

export function findSampleBlog(slug: string): SampleBlog | undefined {
  return SAMPLE_BLOGS.find((b) => b.slug === slug)
}
export function findSampleProject(slug: string): SampleProject | undefined {
  return SAMPLE_PROJECTS.find((p) => p.slug === slug)
}
export function findSampleCourse(slug: string): SampleCourse | undefined {
  return SAMPLE_COURSES.find((c) => c.slug === slug)
}
