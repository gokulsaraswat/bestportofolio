import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { LegalPage, footerPages, type FooterPageSlug } from '@gokulsaraswat/ui'
import { Navbar, Footer } from '@/components/site/navbar'
import { getSiteSettings } from '@/lib/site-settings'
import { stringSetting } from '@/lib/settings-registry'

const OWN_PAGES: FooterPageSlug[] = ['about', 'contact', 'privacy']
const sharedPages = footerPages.filter((p) => !OWN_PAGES.includes(p.slug))

export const dynamicParams = false

export function generateStaticParams() {
  return sharedPages.map((p) => ({ legal: p.slug }))
}

type Props = { params: Promise<{ legal: string }> }

function findPage(slug: string) {
  return sharedPages.find((p) => p.slug === slug)
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = findPage((await params).legal)
  return page ? { title: page.title } : {}
}

export default async function SharedFooterPage({ params }: Props) {
  const page = findPage((await params).legal)
  if (!page) notFound()
  const settings = await getSiteSettings()
  const siteName = typeof settings.name === 'string' && settings.name ? settings.name : 'Gokul Saraswat'
  const contactEmail = stringSetting(settings, 'legalContactEmail') ||
    (typeof settings.email === 'string' && settings.email ? settings.email : 'gokulsaraswat07@gmail.com')
  // Admin override: Settings → Site copy → legalPagesBody JSON {slug: text}
  let override = ''
  try {
    const parsed: unknown = JSON.parse(stringSetting(settings, 'legalPagesBody') || '{}')
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const v = (parsed as Record<string, unknown>)[page.slug]
      if (typeof v === 'string') override = v.replaceAll('{email}', contactEmail).replaceAll('{siteName}', siteName)
    }
  } catch { override = '' }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
        <div className="mx-auto max-w-3xl">
          {override ? (
            <div className="space-y-6 text-sm text-muted-foreground">
              <h1 className="text-3xl font-bold text-foreground">{page.title}</h1>
              {override.split(/\n{2,}/).map((b, i) => b.trim().startsWith('## ')
                ? <h2 key={i} className="text-lg font-semibold text-foreground">{b.trim().slice(3)}</h2>
                : <p key={i} className="whitespace-pre-wrap">{b.trim()}</p>)}
            </div>
          ) : (
            <LegalPage slug={page.slug} siteName={siteName} contactEmail={contactEmail} />
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
