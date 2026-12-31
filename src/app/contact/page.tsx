'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Send, Github, Linkedin, Twitter, Mail, MapPin, Phone, FileDown, Clock, CircleCheck, Globe, Youtube, Code2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toast({ title: 'Please fill in required fields', variant: 'destructive' })
      return
    }
    setSending(true)
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error)
      toast({ title: 'Message sent!', description: 'Thank you for reaching out. I\'ll get back to you soon.' })
      setForm({ name: '', email: '', subject: '', message: '' })
    } catch (err) {
      toast({ title: 'Failed to send', description: (err instanceof Error && err.message) || 'Please try again later.', variant: 'destructive' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1 py-20 px-4">
        <div className="mx-auto max-w-4xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            <h1 className="text-3xl font-bold sm:text-4xl">{str('contactHeading', 'Get in Touch')}</h1>
            <p className="mt-2 text-muted-foreground">{str('contactIntro', 'Have a question or want to work together? Drop me a message.')}</p>
            {settings.showContactAvailability !== false && str('contactAvailability', '') && (
              <p className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary">
                <CircleCheck className="h-4 w-4" aria-hidden="true" />
                {str('contactAvailability', 'Open to backend roles and interesting systems work.')}
              </p>
            )}
          </motion.div>

          <div className="grid gap-8 lg:grid-cols-5">
            {/* Contact Info */}
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="lg:col-span-2 space-y-6">
              <div className="flex items-start gap-3">
                <Mail className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div><p className="text-sm font-medium">Email</p><a href={emailHref} className="text-sm text-muted-foreground hover:text-foreground">{displayEmail}</a></div>
              </div>
              {settings.showContactLocation !== false && (
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div><p className="text-sm font-medium">Location</p><p className="text-sm text-muted-foreground">{str('location', 'Bangalore, Karnataka, India')}</p></div>
              </div>
              )}
              {settings.showContactResponseTime !== false && str('contactResponseTime', '') && (
              <div className="flex items-start gap-3">
                <Clock className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div><p className="text-sm font-medium">Response time</p><p className="text-sm text-muted-foreground">{str('contactResponseTime', 'Usually replies within 2-3 days')}</p></div>
              </div>
              )}
              {settings.showContactResume !== false && safeHref(str('resumeUrl', '')) && (
              <div className="flex items-start gap-3">
                <FileDown className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium">Resume</p>
                  <a href={safeHref(str('resumeUrl', ''))!} download className="text-sm text-muted-foreground hover:text-foreground">Download PDF</a>
                </div>
              </div>
              )}
              {settings.showPhone !== false && typeof settings.phone === 'string' && settings.phone && (
              <div className="flex items-start gap-3">
                <Phone className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                <div><p className="text-sm font-medium">Phone</p><p className="text-sm text-muted-foreground">{settings.phone}</p></div>
              </div>
              )}
              {settings.showContactSocials !== false && (
              <div className="pt-4 border-t">
                <p className="text-sm font-medium mb-3">Connect</p>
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
              <form onSubmit={handleSubmit} className="border-t border-border pt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="name">Name *</Label>
                    <Input id="name" autoComplete="name" maxLength={80} value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Your name" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <Input id="email" type="email" autoComplete="email" maxLength={160} value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="you@example.com" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="subject">Subject</Label>
                  <Input id="subject" maxLength={200} value={form.subject} onChange={e => setForm(f => ({ ...f, subject: e.target.value }))} placeholder="What's this about?" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="message">Message *</Label>
                  <Textarea id="message" rows={5} maxLength={4000} value={form.message} onChange={e => setForm(f => ({ ...f, message: e.target.value }))} placeholder="Tell me about your project or idea..." />
                </div>
                <Button type="submit" disabled={sending} className="w-full gap-2">
                  {sending ? 'Sending...' : <><Send className="h-4 w-4" /> Send Message</>}
                </Button>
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