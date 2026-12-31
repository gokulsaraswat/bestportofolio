import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getFeatureToggles } from '@/lib/site-settings'

const LIMITS = { name: 80, email: 160, subject: 200, message: 4000 } as const
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: NextRequest) {
  try {
    const toggles = await getFeatureToggles()
    if (toggles && !toggles.contactEnabled) {
      return NextResponse.json({ error: 'Contact form is disabled' }, { status: 403 })
    }
    // Fields cap at ~4.4k chars total; refuse a huge body before parsing
    // it into memory (rate limiting alone does not bound payload size).
    const declared = Number(request.headers.get('content-length') ?? 0)
    if (Number.isFinite(declared) && declared > 16384) {
      return NextResponse.json({ error: 'Message is too large' }, { status: 413 })
    }
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }
    // Objects/arrays would otherwise be stored as "[object Object]".
    for (const field of ['name', 'email', 'subject', 'message'] as const) {
      if (body[field] !== undefined && typeof body[field] !== 'string') {
        return NextResponse.json({ error: `${field} must be text` }, { status: 400 })
      }
    }
    // Strip control/bidi-override chars from single-line fields: they
    // garble the admin inbox and can disguise the sender/subject.
    const singleLine = (v: string) => v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()
    const name = singleLine(body.name ?? '')
    const email = singleLine(body.email ?? '')
    const subject = singleLine(body.subject ?? '')
    const message = (body.message ?? '').trim()

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: 'Name, email, and message are required' },
        { status: 400 }
      )
    }
    for (const [field, value] of Object.entries({ name, email, subject, message })) {
      const max = LIMITS[field as keyof typeof LIMITS]
      if (value.length > max) {
        return NextResponse.json(
          { error: `${field[0].toUpperCase()}${field.slice(1)} must be ${max} characters or fewer` },
          { status: 400 }
        )
      }
    }
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: 'Email address looks invalid' }, { status: 400 })
    }
    // Hidden human check (Ft): honeypot always on; Cloudflare
    // Turnstile verified server-side when TURNSTILE_SECRET_KEY is set
    // (invisible widget, NEXT_PUBLIC_TURNSTILE_SITE_KEY on the form).
    if (typeof body.companyWebsite === 'string' && body.companyWebsite.trim()) {
      return NextResponse.json({ success: true }, { status: 201 }) // bot: fake success, store nothing
    }
    const turnstileSecret = process.env.TURNSTILE_SECRET_KEY
    if (turnstileSecret) {
      const token = typeof body.turnstileToken === 'string' ? body.turnstileToken : ''
      const verify = token
        ? await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ secret: turnstileSecret, response: token }),
          }).catch(() => null)
        : null
      const outcome = verify?.ok ? await verify.json().catch(() => null) : null
      if (!outcome?.success) {
        return NextResponse.json({ error: 'Human check failed — please try again.' }, { status: 403 })
      }
    }

    await db.contactMessage.create({
      data: {
        name,
        email,
        subject,
        message,
      },
    })

    // Never echo the stored row back to the anonymous sender.
    return NextResponse.json({ success: true }, { status: 201 })
  } catch (error) {
    console.error('Create contact message error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}