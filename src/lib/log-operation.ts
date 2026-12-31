import { db } from '@/lib/db'

export async function logOperation(data: {
  action: string
  entityType?: string
  entityId?: string
  details?: string
  actor?: string
}) {
  try {
    // Cap every field: titles/actors come from request bodies, and one
    // oversized row bloats every log list that follows.
    const cap = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '')
    await db.operationLog.create({
      data: {
        action: cap(data.action, 100) || 'unknown',
        entityType: cap(data.entityType, 100),
        entityId: cap(data.entityId, 200),
        details: cap(data.details, 4000),
        actor: cap(data.actor, 200) || 'admin',
      },
    })
    // Keep only last 1000 logs — but never 'visit' rows: those ARE the
    // visitor counter, and pruning them silently rewound the count.
    const count = await db.operationLog.count({ where: { action: { not: 'visit' } } })
    if (count > 1000) {
      const logs = await db.operationLog.findMany({
        where: { action: { not: 'visit' } },
        orderBy: { createdAt: 'asc' },
        take: count - 1000,
        select: { id: true },
      })
      if (logs.length > 0) {
        await db.operationLog.deleteMany({
          where: { id: { in: logs.map(l => l.id) } },
        })
      }
    }
  } catch (error) {
    console.error('Failed to log operation:', error)
  }
}

/**
 * Log a failed operation / error. Captures the error message and stack in details.
 */
export async function logError(
  action: string,
  error: unknown,
  context?: {
    entityType?: string
    entityId?: string
    actor?: string
    details?: string
  }
) {
  const errMsg = error instanceof Error
    ? `${error.name}: ${error.message}`
    : String(error)
  const stack = error instanceof Error ? error.stack : ''
  const details = [
    context?.details ? context.details : '',
    `ERROR: ${errMsg}`,
    stack ? `\nSTACK:\n${stack}` : '',
  ].filter(Boolean).join('\n')

  return logOperation({
    action: `error:${action}`,
    entityType: context?.entityType || 'system',
    entityId: context?.entityId || '',
    details,
    actor: context?.actor || 'system',
  })
}
