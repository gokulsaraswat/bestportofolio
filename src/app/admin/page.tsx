'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Loader2, Eye, EyeOff, Lock, AlertTriangle, KeyRound, ShieldCheck, Github, Mail, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { AdminLayout } from '@/components/admin/admin-layout'

/**
 * Admin entry point.
 *
 * Authentication state lives in a signed HttpOnly cookie that JavaScript
 * cannot read or forge. This component asks the server who it is via
 * GET /api/auth — it never trusts anything stored client-side.
 */

interface Session {
  authenticated: boolean
  username?: string
  role?: string
  mustChangePassword?: boolean
  permissions?: string[]
}

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-background">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[500px] w-[800px] rounded-full bg-primary/3 blur-3xl" />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative w-full max-w-sm"
      >
        {children}
        <motion.p
          className="mt-4 text-center text-xs text-muted-foreground"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          One login everywhere &middot;{' '}
          <a className="font-medium text-primary hover:underline" href="https://g-space-mauve.vercel.app/" target="_blank" rel="noreferrer">GSpace</a>{' · '}
          <a className="font-medium text-primary hover:underline" href="https://gokulsaraswat.github.io/Markdown-studio/" target="_blank" rel="noreferrer">InkForge</a>{' · '}
          <a className="font-medium text-primary hover:underline" href="https://gokulmobilize.vercel.app/apps/" target="_blank" rel="noreferrer">G Mobilize</a>
        </motion.p>
      </motion.div>
    </div>
  )
}

function ErrorBanner({ message }: { message: string }) {
  if (!message) return null
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      className="flex items-start gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </motion.div>
  )
}

function LoginForm({ onSuccess }: { onSuccess: (s: Session) => void }) {
  const { toast } = useToast()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [who, setWho] = useState<'employee' | 'customer'>('customer')
  const [email, setEmail] = useState('')
  const [linkSent, setLinkSent] = useState(false)
  const [showPasswordForm, setShowPasswordForm] = useState(false)

  const startOAuth = async (provider: 'github' | 'google') => {
    setError('')
    try {
      const res = await fetch('/api/auth/oauth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'start', provider }),
      })
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error || 'Sign-in unavailable')
      window.location.href = data.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in unavailable')
    }
  }

  const sendMagicLink = async () => {
    setError('')
    if (!email.trim()) { setError('Enter your email first'); return }
    try {
      const res = await fetch('/api/auth/oauth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'email', email }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not send link')
      setLinkSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send link')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!username.trim() || !password.trim()) {
      toast({ title: 'Please fill in all fields', variant: 'destructive' })
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Invalid credentials')

      toast({ title: 'Welcome back!', description: `Signed in as ${data.username}` })
      onSuccess({
        authenticated: true,
        username: data.username,
        role: data.role,
        mustChangePassword: data.mustChangePassword,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid credentials'
      setError(msg)
      toast({ title: 'Sign-in failed', description: msg, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <Card className="shadow-xl border-border/50">
        <CardHeader className="text-center pb-2">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.4, type: 'spring' }}
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary"
          >
            <Lock className="h-7 w-7 text-primary-foreground" />
          </motion.div>
          <CardTitle className="text-xl">Welcome in ✨</CardTitle>
          <CardDescription>Anyone can sign in — saved pages, likes, comments &amp; progress follow you everywhere.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            <ErrorBanner message={error} />
            <div className="flex rounded-full bg-muted p-1" role="group" aria-label="Employee or customer">
              {([['employee', '🧑‍💻 Employee'], ['customer', '🛍️ Customer']] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={who === value} onClick={() => setWho(value)}
                  className={`min-h-11 flex-1 rounded-full px-2 text-sm font-semibold transition-all active:scale-95 ${who === value ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground'}`}>
                  {label}
                </button>
              ))}
            </div>
            <p className="-mt-2 text-center text-xs text-muted-foreground">
              {who === 'employee' ? 'Use the email Gokul added for you.' : 'Just visiting? Sign in and look around.'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => startOAuth('github')}>
                <Github className="mr-2 h-4 w-4" />GitHub
              </Button>
              <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => startOAuth('google')}>
                <Sparkles className="mr-2 h-4 w-4" />Google
              </Button>
            </div>
            {linkSent ? (
              <p className="rounded-2xl bg-primary/10 px-4 py-3 text-center text-sm" role="status">
                📬 Sign-in link sent to <span className="font-medium">{email}</span> — tap it and you are in.
              </p>
            ) : (
              <div className="flex gap-2">
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com" autoComplete="email" aria-label="Email for sign-in link"
                  className="min-h-11 rounded-full" />
                <Button type="button" className="min-h-11 shrink-0 rounded-full" onClick={sendMagicLink}>
                  <Mail className="mr-1.5 h-4 w-4" />Email link
                </Button>
              </div>
            )}
            <button type="button" onClick={() => setShowPasswordForm((v) => !v)}
              className="min-h-11 text-xs font-medium text-muted-foreground hover:text-primary" aria-expanded={showPasswordForm}>
              {showPasswordForm ? 'Hide password sign-in' : 'Password sign-in'}
            </button>
          </div>
          {showPasswordForm && (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Verifying...</>
              ) : (
                'Sign In'
              )}
            </Button>
          </form>
          )}
        </CardContent>
      </Card>
    </AuthShell>
  )
}

function ChangePasswordForm({ username, onDone }: { username: string; onDone: () => void }) {
  const { toast } = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (newPassword !== confirm) {
      setError('New passwords do not match.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Could not change password')

      toast({ title: 'Password updated', description: 'Your new password is now active.' })
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change password')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <Card className="shadow-xl border-border/50">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15">
            <KeyRound className="h-7 w-7 text-amber-500" />
          </div>
          <CardTitle className="text-xl">Choose a new password</CardTitle>
          <CardDescription>
            The account <span className="font-medium text-foreground">{username}</span> is still using
            its original password. Pick a new one to continue.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ErrorBanner message={error} />
            <div className="flex flex-col gap-2">
              <Label htmlFor="current">Current password</Label>
              <Input
                id="current"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new">New password</Label>
              <Input
                id="new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
              <p className="text-xs text-muted-foreground">
                At least 12 characters, with upper and lower case letters and a number.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="confirm">Confirm new password</Label>
              <Input
                id="confirm"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Updating...</>
              ) : (
                <><ShieldCheck className="mr-2 h-4 w-4" />Update password</>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </AuthShell>
  )
}

export default function AdminPage() {
  const router = useRouter()
  const [session, setSession] = useState<Session | null>(null)
  const [checking, setChecking] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/auth', { cache: 'no-store' })
      setSession(await res.json())
    } catch {
      setSession({ authenticated: false })
    } finally {
      setChecking(false)
    }
  }, [])

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const accessToken = hash.get('access_token')
    if (accessToken) {
      window.history.replaceState(null, '', window.location.pathname)
      fetch('/api/auth/oauth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'complete', accessToken }),
      }).then(() => refresh()).catch(() => refresh())
    } else {
      refresh()
    }
  }, [refresh])

  const handleLogout = async () => {
    await fetch('/api/auth', { method: 'DELETE' }).catch(() => {})
    setSession({ authenticated: false })
    router.push('/')
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Verifying access...</p>
        </motion.div>
      </div>
    )
  }

  if (!session?.authenticated) {
    return <LoginForm onSuccess={setSession} />
  }

  if (session.mustChangePassword) {
    return <ChangePasswordForm username={session.username || ''} onDone={refresh} />
  }

  return <AdminLayout onLogout={handleLogout} role={session.role || 'admin'} permissions={session.permissions} />
}
