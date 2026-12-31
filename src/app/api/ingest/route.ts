import { GoogleGenAI } from '@google/genai'
import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/require-admin'
import { contentToPlainText } from '@/lib/mdx'

/**
 * RAG ingest. Content is stripped to plain text first (markdown + MDX
 * component tags removed, prose kept — src/lib/mdx.ts), chunked, and
 * REPLACES any existing chunks for the same (type, source_id) so
 * re-ingesting never duplicates and edits never leave stale chunks.
 * Types must match the documents CHECK constraint
 * (supabase/migrations/001 + 002 for 'snippet').
 */
const ALLOWED_TYPES = new Set([
  'resume',
  'blog',
  'project',
  'course',
  'profile',
  'general',
  'snippet',
])

const CHUNK_CHARS = 1500
const OVERLAP = 150
const MAX_TEXT_CHARS = 200_000

function chunkText(text: string): string[] {
  if (!text) return []
  if (text.length <= CHUNK_CHARS) return [text]
  const out: string[] = []
  let start = 0
  while (start < text.length) {
    let end = Math.min(start + CHUNK_CHARS, text.length)
    if (end < text.length) {
      const brk = text.lastIndexOf('. ', end)
      if (brk > start + CHUNK_CHARS * 0.5) end = brk + 1
    }
    out.push(text.slice(start, end).trim())
    if (end >= text.length) break
    start = end - OVERLAP
  }
  return out.filter(Boolean)
}

function supabaseHeaders(key: string) {
  return {
    'Content-Type': 'application/json',
    apikey: key,
    Authorization: `Bearer ${key}`,
  }
}

async function deleteSource(
  supabaseUrl: string,
  supabaseKey: string,
  type: string,
  sourceId: string,
): Promise<boolean> {
  const url = new URL(`${supabaseUrl}/rest/v1/documents`)
  url.searchParams.set('type', `eq.${type}`)
  url.searchParams.set('source_id', `eq.${sourceId}`)
  const res = await fetch(url.toString(), {
    method: 'DELETE',
    headers: supabaseHeaders(supabaseKey),
  })
  return res.ok
}

// POST /api/ingest — ingest (replace) one source into Supabase
export async function POST(request: NextRequest) {
  const denied = await requirePermission(request, 'rag-bot')
  if (denied) return denied

  try {
    const { text, type, sourceId, sourceTitle, metadata } = (await request.json().catch(() => null)) ?? {}

    if (!text || typeof text !== 'string' || !type || typeof type !== 'string') {
      return NextResponse.json({ error: 'text and type are required' }, { status: 400 })
    }
    if (!ALLOWED_TYPES.has(type)) {
      return NextResponse.json(
        { error: `type must be one of: ${[...ALLOWED_TYPES].join(', ')}` },
        { status: 400 },
      )
    }
    if (text.length > MAX_TEXT_CHARS) {
      return NextResponse.json({ error: 'text too large' }, { status: 413 })
    }
    // Unbounded ids/titles/metadata were stored verbatim and later
    // rode into chat prompts and citation headers.
    if (
      (sourceId !== undefined && (typeof sourceId !== 'string' || sourceId.length > 200)) ||
      (sourceTitle !== undefined && (typeof sourceTitle !== 'string' || sourceTitle.length > 200)) ||
      (metadata !== undefined &&
        (typeof metadata !== 'object' || metadata === null || Array.isArray(metadata) ||
          JSON.stringify(metadata).length > 4000))
    ) {
      return NextResponse.json({ error: 'sourceId/sourceTitle/metadata invalid or too large' }, { status: 400 })
    }

    // Trailing slash made every PostgREST URL `//rest/v1/...` (chat
    // route already normalised this; ingest did not).
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '')
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    const geminiKey = process.env.GEMINI_API_KEY
    if (!supabaseUrl || !supabaseKey || !geminiKey) {
      return NextResponse.json(
        { error: 'RAG not configured. Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and GEMINI_API_KEY' },
        { status: 503 },
      )
    }

    const plain = contentToPlainText(text)
    const chunks = chunkText(plain)
    if (chunks.length === 0) {
      return NextResponse.json({ error: 'No readable text after stripping markdown/MDX' }, { status: 400 })
    }

    const ai = new GoogleGenAI({ apiKey: geminiKey })
    const rows: Array<{
      content: string
      type: string
      source_id: string
      source_title: string
      metadata: Record<string, unknown>
      embedding: number[]
    }> = []
    for (const chunk of chunks) {
      const result = await ai.models.embedContent({
        model: 'gemini-embedding-001',
        contents: chunk,
        config: { outputDimensionality: 768 },
      })
      const embedding = result.embeddings?.[0]?.values
      if (!Array.isArray(embedding) || embedding.length === 0 || embedding.length > 4096 ||
          !embedding.every((v) => typeof v === 'number' && Number.isFinite(v))) {
        return NextResponse.json({ error: 'Failed to generate embedding' }, { status: 500 })
      }
      rows.push({
        content: chunk,
        type,
        source_id: typeof sourceId === 'string' ? sourceId : '',
        source_title: typeof sourceTitle === 'string' ? sourceTitle : '',
        metadata:
          metadata && typeof metadata === 'object' && !Array.isArray(metadata) ? metadata : {},
        embedding,
      })
    }

    // Replace semantics: drop previous chunks of this source first.
    // A failed delete used to be ignored, silently duplicating chunks
    // on every re-ingest; abort instead of inserting on top.
    if (typeof sourceId === 'string' && sourceId) {
      const deleted = await deleteSource(supabaseUrl, supabaseKey, type, sourceId).catch(() => false)
      if (!deleted) {
        return NextResponse.json({ error: 'Failed to clear previous chunks; nothing inserted' }, { status: 502 })
      }
    }

    const insertRes = await fetch(`${supabaseUrl}/rest/v1/documents`, {
      method: 'POST',
      headers: { ...supabaseHeaders(supabaseKey), Prefer: 'return=representation' },
      body: JSON.stringify(rows),
    })
    if (!insertRes.ok) {
      const errorText = await insertRes.text()
      console.error('[SUPABASE] Insert Error', errorText)
      return NextResponse.json({ error: 'Ingest insert failed' }, { status: 500 })
    }

    const data = await insertRes.json()
    return NextResponse.json(
      { success: true, id: data[0]?.id, chunks: rows.length },
      { status: 201 },
    )
  } catch (error) {
    console.error('Ingest error:', error)
    return NextResponse.json({ error: 'Ingestion failed' }, { status: 500 })
  }
}

// DELETE /api/ingest — remove documents by source (stale cleanup)
export async function DELETE(request: NextRequest) {
  const denied = await requirePermission(request, 'rag-bot')
  if (denied) return denied

  try {
    const { sourceId, type } = (await request.json().catch(() => null)) ?? {}
    if (!sourceId || typeof sourceId !== 'string') {
      return NextResponse.json({ error: 'sourceId is required' }, { status: 400 })
    }
    if (type !== undefined && (typeof type !== 'string' || !ALLOWED_TYPES.has(type))) {
      return NextResponse.json({ error: 'Invalid type' }, { status: 400 })
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '')
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json({ error: 'RAG not configured' }, { status: 503 })
    }

    const url = new URL(`${supabaseUrl}/rest/v1/documents`)
    url.searchParams.set('source_id', `eq.${sourceId}`)
    if (type) url.searchParams.set('type', `eq.${type}`)

    const res = await fetch(url.toString(), {
      method: 'DELETE',
      headers: supabaseHeaders(supabaseKey),
    })
    if (!res.ok) {
      return NextResponse.json({ error: 'Failed to delete documents' }, { status: 500 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Ingest delete error:', error)
    return NextResponse.json({ error: 'Delete failed' }, { status: 500 })
  }
}
