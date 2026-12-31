import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Navbar, Footer } from '@/components/site/navbar'
import { getSiteSettings } from '@/lib/site-settings'
import { boolSetting, stringSetting } from '@/lib/settings-registry'

// Admin-editable (Settings → Site copy): heading, updated line, body
// (## = section heading, {email} = legal contact email), on/off.
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings()
  const name = typeof settings.name === 'string' && settings.name ? settings.name : 'Gokul Saraswat'
  return { title: `${stringSetting(settings, 'privacyHeading')} - ${name}` }
}

export default async function PrivacyPage() {
  const settings = await getSiteSettings()
  if (!boolSetting(settings, 'showPrivacy')) notFound()
  const email =
    stringSetting(settings, 'legalContactEmail') ||
    (typeof settings.email === 'string' && settings.email ? settings.email : 'gokulsaraswat07@gmail.com')
  const body = stringSetting(settings, 'privacyBody').replaceAll('{email}', email)
  const blocks = body.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
        <div className="mx-auto max-w-3xl">
          <h1 className="text-3xl font-bold mb-8">{stringSetting(settings, 'privacyHeading')}</h1>
          <div className="prose prose-neutral dark:prose-invert max-w-none space-y-6 text-sm text-muted-foreground">
            <p className="text-base text-foreground">{stringSetting(settings, 'privacyUpdated')}</p>
            {blocks.map((block, i) =>
              block.startsWith('## ') ? (
                <h2 key={i} className="text-lg font-semibold text-foreground mb-2">{block.slice(3)}</h2>
              ) : (
                <p key={i} className="whitespace-pre-wrap">{block}</p>
              ),
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
