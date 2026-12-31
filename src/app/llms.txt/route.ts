import { SITE_URL } from '@/lib/site-url'

export const dynamic = 'force-static'

/** llms.txt — same facts as the site, for AI crawlers. */
export function GET() {
  const body = `# Gokul Saraswat — Backend SDE (Java / Spring Boot)

> APIs and services that stay up when traffic doesn't stay down:
> microservices, Kafka, Redis and system design.

## Pages
- [Home](${SITE_URL}/): featured systems, stack, writing and courses
- [About](${SITE_URL}/about): story and experience
- [Projects](${SITE_URL}/projects): systems built, with architecture notes
- [Blog](${SITE_URL}/blog): articles and notes
- [Courses](${SITE_URL}/courses): structured learning paths
- [Snippets](${SITE_URL}/snippets): reusable code
- [Contact](${SITE_URL}/contact): get in touch

## Feeds
- [RSS](${SITE_URL}/feed.xml)
- [Sitemap](${SITE_URL}/sitemap.xml)
`
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
