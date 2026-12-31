'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { Navbar, Footer } from '@/components/site/navbar'
import { FileDown, ExternalLink, X } from 'lucide-react'
import { useAppSettings } from '@/hooks/use-app-settings'
import { safeHref, safeMediaSrc } from '@/lib/safe-url'
import { StackMarquee } from '@/components/site/stack-marquee'
import { parseSkillCategories, flattenSkills } from '@/components/site/skills-matrix'

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.5, ease: 'easeOut' as const } }),
}

const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
}

const item = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
}

const DEFAULT_CERTIFICATIONS = [
  { name: 'Oracle Java 8', url: 'https://education.oracle.com/' },
  { name: 'Oracle DB/SQL', url: 'https://education.oracle.com/' },
  { name: 'GDSC Cloud Track', url: 'https://developers.google.com/community/gdsc' },
]

const achievements = [
  { title: '3 Stars', subtitle: 'CodeChef Rating: 1414', description: '500+ problems across LeetCode, CodeChef, and GeeksforGeeks', url: 'https://www.codechef.com/' },
  { title: '30%', subtitle: 'API Latency Reduction', description: 'Through WebLogic optimizations across global banking rollouts', url: '' },
]

export default function AboutPage() {
  const settings = useAppSettings()
  const [fullCert, setFullCert] = useState<{ name: string; image: string; url: string } | null>(null)
  const str = (key: string, fallback: string) =>
    typeof settings[key] === 'string' && (settings[key] as string).trim()
      ? (settings[key] as string)
      : fallback
  const shortname = str('shortname', '')
  // /\evil.com passed the old regex (protocol-relative image load) and
  // credentialed https was allowed; safeMediaSrc rejects both.
  const avatarUrl = safeMediaSrc(str('avatarUrl', '')) ?? ''
  const showAvatar = !!avatarUrl
  const url = (key: string, fallback: string) => safeHref(str(key, fallback)) ?? fallback
  const occupation = str('occupation', 'Developer')
  const company = str('company', '')
  const bio = str('bio', '')
  const tagline = str('tagline', '')
  const certifications = (() => {
    try {
      const parsed = JSON.parse(str('certifications', '[]'))
      if (Array.isArray(parsed)) {
        const list = parsed
          .filter((c) => c && typeof c.name === 'string')
          .map((c) => ({ name: c.name as string, url: typeof c.url === 'string' ? c.url : '', image: typeof c.image === 'string' ? c.image : '' }))
        if (list.length > 0) return list
      }
    } catch { /* fall through */ }
    return DEFAULT_CERTIFICATIONS
  })()
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
        <div className="mx-auto max-w-4xl">
          {/* Header */}
          <motion.div className="mb-6" initial="hidden" animate="visible" variants={fadeUp} custom={0}>
            <div className="flex items-center gap-4">
              {showAvatar && (
                // eslint-disable-next-line @next/next/no-img-element -- admin URL, unknown dimensions; hides itself if it fails to load
                <img
                  src={avatarUrl}
                  alt={shortname || str('name', 'Gokul Saraswat')}
                  width={64}
                  height={64}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => { e.currentTarget.style.display = 'none' }}
                  className="h-16 w-16 shrink-0 rounded-full border object-cover"
                />
              )}
              <div>
                <h1 className="text-3xl font-bold sm:text-4xl">About {shortname || 'Me'}</h1>
                <p className="mt-2 text-lg text-muted-foreground">{occupation}{company ? <> &middot; {company}</> : null}</p>
              </div>
            </div>
          </motion.div>

          {/* Animated stack strip (logos) — settings hide/edit */}
          {settings.enableStackMarquee !== false && settings.showStack !== false && (
            <motion.section className="mb-6" initial="hidden" animate="visible" variants={fadeUp} custom={1} aria-label="Tech stack">
              <h2 className="mb-3 text-xl font-bold">{str('stackHeading', 'Stack')}</h2>
              <StackMarquee
                items={flattenSkills(parseSkillCategories(typeof settings.skills === 'string' ? settings.skills : undefined))}
                label="Tech stack logos"
                speed={settings.stackMarqueeSpeed === 'slow' || settings.stackMarqueeSpeed === 'fast' ? settings.stackMarqueeSpeed : 'normal'}
              />
            </motion.section>
          )}

          {/* Summary */}
          {(bio || tagline) && (
            <motion.section className="mb-6 space-y-4" initial="hidden" animate="visible" variants={stagger}>
              {tagline && <motion.p className="text-lg font-medium text-primary" variants={item}>{tagline}</motion.p>}
              {bio && <motion.p className="text-lg leading-relaxed text-foreground/90 whitespace-pre-wrap" variants={item}>{bio}</motion.p>}
            </motion.section>
          )}
          <motion.section className="mb-6 space-y-4" initial="hidden" animate="visible" variants={stagger}>
            <motion.p className="text-lg leading-relaxed text-foreground/90" variants={item}>
              {str('aboutSummary', 'Developer building APIs and services with Java and Spring Boot — systems designed for failure, explained clearly.')}
            </motion.p>
            <motion.p className="text-lg leading-relaxed text-muted-foreground" variants={item}>
              {str('aboutSummary2', 'I own the end-to-end SDLC: API design, production deployments and root-cause analysis.')}
            </motion.p>
          </motion.section>

          {/* Experience */}
          {settings.showAboutExperience !== false && (
          <motion.section className="mb-6" initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} variants={fadeUp} custom={0}>
            <h2 className="text-xl font-bold mb-6">Experience</h2>
            <div className="space-y-8">
              <motion.div className="relative pl-8 border-l-2 border-primary/20" variants={item}>
                <motion.div
                  className="absolute left-0 top-0 h-4 w-4 -translate-x-[9px] rounded-full bg-primary"
                  initial={{ scale: 0 }}
                  whileInView={{ scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.2, type: 'spring' }}
                />
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-1">
                  <h3 className="font-semibold">Associate Consultant</h3>
                  <span className="text-sm text-muted-foreground">3 Years</span>
                </div>
                <p className="text-sm font-medium text-primary mb-3">Oracle Financial Services Software &middot; Bangalore, India</p>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex gap-2"><span className="text-primary mt-1 shrink-0">&#x2022;</span><span>Designed and implemented a Report Microservice to aggregate complex transactional and audit data from Oracle BIP using optimized SQL, delivering Base64-encoded PDF/Excel output via Spring Boot REST APIs.</span></li>
                  <li className="flex gap-2"><span className="text-primary mt-1 shrink-0">&#x2022;</span><span>Integrated reporting services as virtual layers in Oracle Banking Microservices Architecture (OBX) using OJET, designing dynamic menu hierarchies for custom enterprise banking modules.</span></li>
                  <li className="flex gap-2"><span className="text-primary mt-1 shrink-0">&#x2022;</span><span>Engineered end-to-end backend integrations and WebLogic server optimizations, <span className="font-semibold text-foreground">decreasing API transaction latency by 30%</span> across multiple global banking rollouts.</span></li>
                  <li className="flex gap-2"><span className="text-primary mt-1 shrink-0">&#x2022;</span><span>Formulated 30+ RESTful APIs utilizing standardized microservices configuration, mitigating system integration friction and ensuring atomic transactional behavior.</span></li>
                  <li className="flex gap-2"><span className="text-primary mt-1 shrink-0">&#x2022;</span><span>Delivered Tier-3 production support for high-availability banking apps, resolving 100+ critical production bottlenecks (RCA) to maintain <span className="font-semibold text-foreground">98% system uptime</span>.</span></li>
                  <li className="flex gap-2"><span className="text-primary mt-1 shrink-0">&#x2022;</span><span>Managed EOD batch processing and data migration for 1 year of historical core banking transactions, guaranteeing <span className="font-semibold text-foreground">99.9% data integrity</span> and zero cutover loss.</span></li>
                </ul>
              </motion.div>

              <motion.div className="relative pl-8 border-l-2 border-primary/20" variants={item}>
                <motion.div
                  className="absolute left-0 top-0 h-4 w-4 -translate-x-[9px] rounded-full bg-primary/60"
                  initial={{ scale: 0 }}
                  whileInView={{ scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.2, type: 'spring' }}
                />
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-1">
                  <h3 className="font-semibold">SDE Intern</h3>
                  <span className="text-sm text-muted-foreground">Feb 2023 &ndash; Jul 2023</span>
                </div>
                <p className="text-sm font-medium text-primary mb-3">Devsnest &middot; Bangalore, India</p>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex gap-2"><span className="text-primary mt-1 shrink-0">&#x2022;</span><span>Developed a React-JS frontend featuring Firebase Authentication and Redis caching, reducing application latency by 30%.</span></li>
                  <li className="flex gap-2"><span className="text-primary mt-1 shrink-0">&#x2022;</span><span>Contributed to an Agile team of 5, ensuring timely sprint deliveries and high-quality feature implementation.</span></li>
                </ul>
              </motion.div>
            </div>
          </motion.section>

          )}
          {/* Education */}
          <motion.section className="mb-6" initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} variants={fadeUp} custom={0}>
            <h2 className="text-xl font-bold mb-6">Education</h2>
            <motion.div className="border-t border-border pt-6 transition-colors" variants={item}>
              <h3 className="font-semibold">BE in Information Science and Engineering</h3>
              <p className="text-sm text-muted-foreground">BMS Institute Of Technology and Management &middot; August 2019 &ndash; June 2023</p>
              <p className="text-sm text-muted-foreground">Bangalore, India</p>
            </motion.div>
          </motion.section>
          )}

          {/* Certifications — clickable links */}
          <motion.section className="mb-6" initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} variants={fadeUp} custom={0}>
            <h2 className="text-xl font-bold mb-6">Certifications</h2>
            <motion.div className="flex flex-wrap gap-3" variants={stagger}>
              {certifications.map((cert) => {
                const href = safeHref(cert.url)
                const image = safeMediaSrc(cert.image)
                return (
                  <motion.span key={cert.name} variants={item} className="group relative">
                    <button type="button"
                      onClick={() => { if (image) setFullCert({ name: cert.name, image, url: href ?? '' }); else if (href) window.open(href, '_blank', 'noreferrer') }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-all hover:scale-[1.03] hover:border-primary/50 active:scale-95"
                      aria-label={image ? `View ${cert.name} certificate full size` : cert.name}>
                      {cert.name}
                      {href && <ExternalLink className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />}
                    </button>
                    {image && (
                      <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-56 -translate-x-1/2 overflow-hidden rounded-2xl shadow-2xl ring-1 ring-border transition-all duration-300 group-hover:block group-focus-within:block">
                        {/* eslint-disable-next-line @next/next/no-img-element -- certificate preview, admin media */}
                        <img src={image} alt="" loading="lazy" className="w-full object-cover" />
                      </span>
                    )}
                  </motion.span>
                )
              })}
            </motion.div>
          </motion.section>

          {/* Achievements — clickable links */}
          <motion.section className="mb-6" initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} variants={fadeUp} custom={0}>
            <h2 className="text-xl font-bold mb-6">Achievements</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {achievements.map((ach, i) => (
                <motion.div key={i} variants={item} whileHover={{ y: -2 }}>
                  {safeHref(ach.url) ? (
                    <a href={safeHref(ach.url)!} target="_blank" rel="noreferrer" className="block">
                      <div className="border-t border-border pt-6 hover:border-primary/40 transition-colors group">
                        <p className="text-3xl font-bold text-primary">{ach.title}</p>
                        <p className="text-sm font-medium mt-1">{ach.subtitle}</p>
                        <p className="text-xs text-muted-foreground mt-1">{ach.description}</p>
                        <ExternalLink className="h-3.5 w-3.5 mt-3 text-muted-foreground group-hover:text-primary transition-colors" />
                      </div>
                    </a>
                  ) : (
                    <div className="border-t border-border pt-6 transition-colors">
                      <p className="text-3xl font-bold text-primary">{ach.title}</p>
                      <p className="text-sm font-medium mt-1">{ach.subtitle}</p>
                      <p className="text-xs text-muted-foreground mt-1">{ach.description}</p>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          </motion.section>

          {(() => {
            let images: string[] = []
            try {
              const parsed = JSON.parse(str('carouselImages', '[]'))
              if (Array.isArray(parsed)) {
                // Stored strings went straight into <img src>: drop
                // non-http(s)/relative values and duplicates (dup keys).
                images = [...new Set(parsed.map((i) => safeMediaSrc(i)).filter((i): i is string => !!i))]
              }
            } catch { images = [] }
            return images.length > 0 ? (
              <motion.section className="mb-6" initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} variants={fadeUp} custom={0}>
                <div className="flex gap-4 overflow-x-auto pb-2">
                  {images.map((src) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={src} src={src} alt="Portfolio photo" loading="lazy" decoding="async"
                      className="h-48 w-auto shrink-0 rounded-xl border object-cover" />
                  ))}
                </div>
              </motion.section>
            ) : null
          })()}

          {/* Connect / Resume Download */}
          <motion.section className="mb-6" initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} variants={fadeUp} custom={0}>
            <h2 className="text-xl font-bold mb-6">Connect</h2>
            <div className="flex flex-wrap gap-3">
              <a
                href={url('twitterUrl', 'https://twitter.com/gokulsaraswat')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border px-5 py-3 text-sm font-medium hover:border-primary/50 transition-colors"
              >
                Twitter / X
              </a>
              <a
                href={url('linkedinUrl', 'https://www.linkedin.com/in/gokulsaraswat')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border px-5 py-3 text-sm font-medium hover:border-primary/50 transition-colors"
              >
                LinkedIn
              </a>
              <a
                href={url('githubUrl', 'https://github.com/gokulsaraswat')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border px-5 py-3 text-sm font-medium hover:border-primary/50 transition-colors"
              >
                GitHub
              </a>
              {[
                ['websiteUrl', 'Website'], ['youtube', 'YouTube'], ['spotify', 'Spotify'],
                ['codechef', 'CodeChef'], ['leetcode', 'LeetCode'],
              ].map(([key, label]) => {
                const href = safeHref(str(key, '')) ?? ''
                return href ? (
                  <a key={key} href={href} target="_blank" rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border px-5 py-3 text-sm font-medium hover:border-primary/50 transition-colors">
                    {label}
                  </a>
                ) : null
              })}
              {/* Resume Download */}
              <Link
                href={url('resumeUrl', '/Gokul_Saraswat.pdf')}
                download
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                <FileDown className="h-4 w-4" />
                Resume
              </Link>
            </div>
          </motion.section>

          {/* Engineering Philosophy */}
          <motion.section className="mb-6" initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} variants={fadeUp} custom={0}>
            <h2 className="text-xl font-bold mb-6">Engineering Philosophy</h2>
            <div className="grid gap-6 sm:grid-cols-2">
              <motion.div className="border-t border-border pt-6 transition-colors" variants={item} whileHover={{ y: -2 }}>
                <h3 className="font-semibold mb-2">Code Reviews</h3>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {str('codeReviewPhilosophy', 'I believe in constructive, empathetic code reviews. I focus on maintaining consistency with project style guides, keeping PRs small and manageable, and treating reviews as a collaborative learning opportunity rather than a gatekeeping exercise. Every review should leave the codebase better than it was found.')}
                </p>
              </motion.div>
              <motion.div className="border-t border-border pt-6 transition-colors" variants={item} whileHover={{ y: -2 }}>
                <h3 className="font-semibold mb-2">Agile &amp; Scrum</h3>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {str('agileExperience', 'Experienced in Sprint Planning, backlog grooming, and breaking down monolithic business requirements into technical tasks. I thrive in iterative environments where feedback loops are short and collaboration drives quality outcomes.')}
                </p>
              </motion.div>
            </div>
          </motion.section>
        </div>
        <AnimatePresence>
          {fullCert && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[80] grid place-items-center bg-black/80 p-4 backdrop-blur-sm"
              role="dialog" aria-modal="true" aria-label={`${fullCert.name} certificate`}
              onClick={() => setFullCert(null)}>
              <motion.figure initial={{ scale: 0.92, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }}
                transition={{ type: 'spring', damping: 24, stiffness: 300 }}
                className="max-h-[90dvh] w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
                {/* eslint-disable-next-line @next/next/no-img-element -- full certificate, admin media */}
                <img src={fullCert.image} alt={fullCert.name} className="max-h-[80dvh] w-full rounded-2xl object-contain" />
                <figcaption className="mt-3 flex items-center justify-center gap-3 text-sm text-white">
                  {fullCert.name}
                  {fullCert.url && <a href={fullCert.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 font-medium text-primary">Verify <ExternalLink className="h-3.5 w-3.5" /></a>}
                  <button type="button" onClick={() => setFullCert(null)} aria-label="Close certificate"
                    className="glass-mirror grid h-11 w-11 place-items-center rounded-full text-white"><X className="h-4 w-4" /></button>
                </figcaption>
              </motion.figure>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  )
}