/**
 * Tech-stack logo lookup via the Simple Icons CDN
 * (https://cdn.simpleicons.org/<slug>/<hex>) — brand marks under their
 * owners' trademarks, served by the Simple Icons project (CC0 icon
 * paths). Unknown names return null and render as a plain text chip.
 * Pure data/functions so it is unit-testable standalone.
 */

const ICONS: Record<string, [slug: string, hex: string]> = {
  java: ['openjdk', 'ED8B00'],
  'java 8/17': ['openjdk', 'ED8B00'],
  'spring boot': ['springboot', '6DB33F'],
  spring: ['spring', '6DB33F'],
  kubernetes: ['kubernetes', '326CE5'],
  k8s: ['kubernetes', '326CE5'],
  docker: ['docker', '2496ED'],
  aws: ['amazonwebservices', 'FF9900'],
  gcp: ['googlecloud', '4285F4'],
  'google cloud': ['googlecloud', '4285F4'],
  oci: ['oracle', 'F80000'],
  oracle: ['oracle', 'F80000'],
  terraform: ['terraform', '844FBA'],
  grafana: ['grafana', 'F46800'],
  prometheus: ['prometheus', 'E6522C'],
  kafka: ['apachekafka', '231F20'],
  redis: ['redis', 'FF4438'],
  postgresql: ['postgresql', '4169E1'],
  postgres: ['postgresql', '4169E1'],
  mysql: ['mysql', '4479A1'],
  mongodb: ['mongodb', '47A248'],
  sql: ['postgresql', '4169E1'],
  python: ['python', '3776AB'],
  javascript: ['javascript', 'F7DF1E'],
  typescript: ['typescript', '3178C6'],
  react: ['react', '61DAFB'],
  'next.js': ['nextdotjs', '000000'],
  nextjs: ['nextdotjs', '000000'],
  'node.js': ['nodedotjs', '5FA04E'],
  nodejs: ['nodedotjs', '5FA04E'],
  git: ['git', 'F05032'],
  github: ['github', '181717'],
  linux: ['linux', 'FCC624'],
  postman: ['postman', 'FF6C37'],
  graphql: ['graphql', 'E10098'],
  jwt: ['jsonwebtokens', '000000'],
  'oauth 2.0': ['oauth', 'EB5424'],
  oauth: ['oauth', 'EB5424'],
  'c++': ['cplusplus', '00599C'],
  junit: ['junit5', '25A162'],
  flyway: ['flyway', 'CC0200'],
  nginx: ['nginx', '009639'],
  elasticsearch: ['elasticsearch', '005571'],
  supabase: ['supabase', '3FCF8E'],
  vercel: ['vercel', '000000'],
  tailwind: ['tailwindcss', '06B6D4'],
  'tailwind css': ['tailwindcss', '06B6D4'],
  microservices: ['kubernetes', '326CE5'],
}

/** CDN logo URL for a stack/tag name, or null (text-chip fallback). */
export function techIconUrl(name: string): string | null {
  const hit = ICONS[name.trim().toLowerCase()]
  return hit ? `https://cdn.simpleicons.org/${hit[0]}/${hit[1]}` : null
}
