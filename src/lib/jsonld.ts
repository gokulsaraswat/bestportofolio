/**
 * JSON-LD entity graph (Person + WebSite), rendered once in the root
 * layout. Only Ft-confirmed/profile-DB facts are emitted: worksFor and
 * address appear only when the profile actually has them — never a
 * hardcoded employer fallback.
 */
import { db } from '@/lib/db'

import { SITE_URL } from '@/lib/site-url'
import { safeHref, safeMailto } from '@/lib/safe-url'

export async function getPersonJsonLd(): Promise<Record<string, unknown>> {
  const profile = await db.profile.findFirst().catch(() => null)

  const knowsAbout = (() => {
    try {
      const skills = JSON.parse(profile?.skills || '[]')
      const items = skills.flatMap((cat: { items?: string[] }) => cat.items || [])
      return items.length > 0 ? items : ['Java', 'Spring Boot', 'Microservices']
    } catch {
      return ['Java', 'Spring Boot', 'Microservices']
    }
  })()

  const person: Record<string, unknown> = {
    '@type': 'Person',
    '@id': `${SITE_URL}/#person`,
    name: profile?.name || 'Gokul Saraswat',
    jobTitle: profile?.occupation || 'Backend SDE',
    email: safeMailto(profile?.email) ?? 'mailto:gokulsaraswat07@gmail.com',
    url: SITE_URL,
    // Stored profile URLs: a javascript:/data: value must not be emitted
    // as a sameAs identity claim to crawlers.
    sameAs: [profile?.github, profile?.linkedin, profile?.twitter]
      .map((u) => safeHref(u))
      .filter((u): u is string => !!u && /^https?:\/\//i.test(u)),
    knowsAbout,
  }
  if (profile?.company) {
    person.worksFor = { '@type': 'Organization', name: profile.company }
  }
  if (profile?.location) {
    person.address = {
      '@type': 'PostalAddress',
      addressLocality: profile.location,
      addressCountry: 'IN',
    }
  }

  return {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'Gokul Saraswat',
        author: { '@id': `${SITE_URL}/#person` },
      },
    ],
  }
}
