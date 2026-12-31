'use client'

import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Send, Github, Linkedin, Twitter, Mail, MapPin, Phone, Globe, Youtube, Code2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Navbar, Footer } from '@/components/site/navbar'
import { useToast } from '@/hooks/use-toast'
import { useAppSettings } from '@/hooks/use-app-settings'
import { safeHref, safeMailto } from '@/lib/safe-url'

export default function ContactPage() {
  const { toast } = useToast()
  const settings = useAppSettings()
  const str = (key: string, fallback: string) =>
    typeof settings[key] === 'string' && (settings[key] as string).trim()
      ? (settings[key] as string)
      : fallback
  const displayEmail =
    settings.showContactEmail === true
      ? str('contactEmail', str('email', 'gokulsaraswat07@gmail.com'))
      : str('email', 'gokulsaraswat07@gmail.com')
  const url = (key: string, fallback: string) => safeHref(str(key, fallback)) ?? fallback
  const emailHref = safeMailto(displayEmail) ?? 'mailto:gokulsaraswat07@gmail.com'
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [sending, setSending] = useState(false)
  const [step, setStep] = useState<1 | 2>(1)
  const [honeypot, setHoneypot] = useState('')
  const turnstileRef = useRef<HTMLDivElement>(null)
  const turnstileToken = useRef('')
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  // Hidden human check: invisible Turnstile only when configured.
  useEffect(() => {
    if (!turnstileSiteKey || !turnstileRef.current) return
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.onload = () => {
      const w = window as unknown as { turnstile?: { render: (el: HTMLElement, opts: Record<string, unknown>) => void } }
      if (w.turnstile && turnstileRef.current) {
        w.turnstile.render(turnstileRef.current, {
          sitekey: turnstileSiteKey, size: 'invisible',
          callback: (token: string) => { turnstileToken.current = token },
        })
      }
    }
    document.head.appendChild(script)
    return () => { script.remove() }
  }, [turnstileSiteKey])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Progressive (Ft): message first, send beside it; tapping send
    // asks name/email (subject optional), then really sends.
    if (step === 1) {
      if (!form.message.trim()) { toast({ title: 'Write your message first', variant: 'destructive' }); return }
      setStep(2)
      return
    }
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast({ title: 'Name and email so I can reply', variant: 'destructive' })
      return
    }
    setSending(true)
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, companyWebsite: honeypot, turnstileToken: turnstileToken.current }) })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error)
      toast({ title: str('contactSuccessTitle', 'Message sent!'), description: str('contactSuccessText', "Thank you for reaching out. I'll get back to you soon.") })
      setForm({ name: '', email: '', subject: '', message: '' }); setStep(1)
    } catch (err) {
      toast({ title: 'Failed to send', description: (err instanceof Error && err.message) || 'Please try again later.', variant: 'destructive' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 px-4 pb-10 pt-20">
        <div className="mx-auto max-w-4xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-4">
            <h1 className="text-3xl font-bold sm:text-4xl">{str('contactHeading', 'Get in Touch')}</h1>
            <p className="mt-2 text-muted-foreground">{str('contactIntro', 'Have a question or want to work together? Drop me a message.')}</p>
            {settings.showContactAvailability !== false && str('contactAvailability', '') && (
              <p className="mt-2 inline-flex max-w-full items-center gap-2 truncate rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
                <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                </span>
                <span className="truncate">{str('contactAvailability', 'Open to interesting systems work — say hi')}</span>
              </p>
            )}
            {settings.showContactResponseTime === true && str('contactResponseTime', '') && (
              <p className="mt-2 text-xs text-muted-foreground">{str('contactResponseTime', '')}</p>
            )}
            {settings.showContactResume === true && (
              <p className="mt-3"><a href={url('resumeUrl', '/Gokul_Saraswat.pdf')} download
                className="inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium hover:border-primary/50 hover:text-primary">
                {str('resumeLabel', 'Resume')}</a></p>
            )}
          </motion.div>

          <div className="grid gap-8 lg:grid-cols-5">
            {/* Contact Info */}
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="lg:col-span-2 space-y-6">
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div><p className="text-sm font-medium">{str('contactEmailLabel', 'Email')}</p><a href={emailHref} className="inline-flex min-h-11 items-center break-all text-sm text-muted-foreground hover:text-foreground">{displayEmail}</a></div>
              </div>
              {settings.showContactLocation !== false && (
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div><p className="text-sm font-medium">{str('contactLocationLabel', 'Location')}</p><p className="text-sm text-muted-foreground">{str('location', 'Bangalore, Karnataka, India')}</p></div>
              </div>
              )}
              {settings.showPhone !== false && typeof settings.phone === 'string' && settings.phone && (
              <div className="flex items-start gap-3">
                <Phone className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div><p className="text-sm font-medium">{str('contactPhoneLabel', 'Phone')}</p><p className="text-sm text-muted-foreground">{settings.phone}</p></div>
              </div>
              )}
              {settings.showContactSocials !== false && (
              <div className="pt-4 border-t">
                <p className="text-sm font-medium mb-3">{str('contactConnectHeading', 'Connect')}</p>
                <div className="flex gap-3">
                  <a href={url('githubUrl', 'https://github.com/gokulsaraswat')} target="_blank" rel="noreferrer" className="flex min-h-11 min-w-11 items-center justify-center rounded-full border hover:bg-accent hover:border-primary/50 hover:text-primary transition-colors" aria-label="GitHub"><Github className="h-5 w-5" /></a>
                  <a href={url('linkedinUrl', 'https://www.linkedin.com/in/gokulsaraswat')} target="_blank" rel="noreferrer" className="flex min-h-11 min-w-11 items-center justify-center rounded-full border hover:bg-accent hover:border-primary/50 hover:text-primary transition-colors" aria-label="LinkedIn"><Linkedin className="h-5 w-5" /></a>
                  <a href={url('twitterUrl', 'https://x.com/gokulsaraswat')} target="_blank" rel="noreferrer" className="flex min-h-11 min-w-11 items-center justify-center rounded-full border hover:bg-accent hover:border-primary/50 hover:text-primary transition-colors" aria-label="X.com"><svg
                    viewBox="0 0 24 24" 
                    aria-hidden="true" 
                    className="h-5 w-5 fill-current"
                  >
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg></a>
                  {safeHref(str('youtube', '')) && (
                    <a href={safeHref(str('youtube', ''))!} target="_blank" rel="noreferrer" className="flex min-h-11 min-w-11 items-center justify-center rounded-full border hover:bg-accent hover:border-primary/50 hover:text-primary transition-colors" aria-label="YouTube"><Youtube className="h-5 w-5" /></a>
                  )}
                  {safeHref(str('websiteUrl', '')) && (
                    <a href={safeHref(str('websiteUrl', ''))!} target="_blank" rel="noreferrer" className="flex min-h-11 min-w-11 items-center justify-center rounded-full border hover:bg-accent hover:border-primary/50 hover:text-primary transition-colors" aria-label="Website"><Globe className="h-5 w-5" /></a>
                  )}
                  {safeHref(str('leetcode', '')) && (
                    <a href={safeHref(str('leetcode', ''))!} target="_blank" rel="noreferrer" className="flex min-h-11 min-w-11 items-center justify-center rounded-full border hover:bg-accent hover:border-primary/50 hover:text-primary transition-colors" aria-label="LeetCode"><Code2 className="h-5 w-5" /></a>
                  )}
                  {safeHref(str('codechef', '')) && (
                    <a href={safeHref(str('codechef', ''))!} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center rounded-full border px-3 text-xs font-medium hover:bg-accent hover:border-primary/50 hover:text-primary transition-colors" aria-label="CodeChef">CodeChef</a>
                  )}
                </div>
              </div>
              )}
            </motion.div>

            {/* Form */}
            {settings.showContactForm !== false && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="lg:col-span-3">
              <form onSubmit={handleSubmit} className="space-y-3">
                <input type="text" value={honeypot} onChange={(e) => setHoneypot(e.target.value)}
                  name="companyWebsite" tabIndex={-1} autoComplete="off" aria-hidden="true"
                  className="absolute -left-[9999px] h-0 w-0 opacity-0" />
                <div ref={turnstileRef} aria-hidden="true" />
                <div className="flex items-end gap-2">
                  <Textarea id="message" aria-label="Message" rows={3} maxLength={4000} value={form.message}
                    onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
                    placeholder={str('contactMessagePlaceholder', "What's on your mind?")}
                    className="min-w-0 flex-1 resize-none rounded-3xl bg-muted/50 px-4 py-3" />
                  <button type="submit" disabled={sending || (step === 1 && !form.message.trim())}
                    aria-label={step === 1 ? 'Continue' : 'Send message'}
                    className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 transition-all enabled:hover:scale-105 enabled:active:scale-90 disabled:opacity-40">
                    <Send className="h-5 w-5" />
                  </button>
                </div>
                {step === 2 && (
                  <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }} className="space-y-3">
                    <p className="text-sm font-medium">{str('contactStep2Heading', "Almost there — who's this from?")}</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input id="name" aria-label="Name" autoComplete="name" autoFocus maxLength={80} value={form.name}
                        onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder={str('contactNamePlaceholder', 'Your name')}
                        className="h-12 rounded-full bg-muted/50 px-4" />
                      <Input id="email" aria-label="Email" type="email" autoComplete="email" maxLength={160} value={form.email}
                        onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@example.com"
                        className="h-12 rounded-full bg-muted/50 px-4" />
                    </div>
                    <Input id="subject" aria-label="Subject (optional)" maxLength={200} value={form.subject}
                      onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} placeholder={str('contactSubjectPlaceholder', 'Subject (optional)')}
                      className="h-12 rounded-full bg-muted/50 px-4" />
                    <Button type="submit" disabled={sending} className="h-12 w-full gap-2 rounded-full">
                      {sending ? 'Sending…' : <><Send className="h-4 w-4" /> Send</>}
                    </Button>
                  </motion.div>
                )}
              </form>
            </motion.div>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}