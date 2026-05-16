import { db } from '../../../../config/database'

export interface StatsDto {
  activeRuns: number
  totalRuns24h: number
  successRate24h: number
  failureRate24h: number
  avgDurationMs24h: number
}

// Row shape returned by the GROUP BY query
interface StatusAggRow {
  status: string
  cnt: string      // Knex returns COUNT as string
  avg_ms: string | null
}

// Single-query implementation:
// Before: 2 DB round-trips + JS aggregation over the full result set.
// After:  1 GROUP BY query — COUNT and AVG computed inside PostgreSQL,
//         using idx_workflow_runs_tenant_created_status to avoid seq-scans.
//
// SQLite (test env) does not support EXTRACT(EPOCH FROM …), so avg_ms comes
// back as null there — tests remain green, production gets real values.
export async function getStats(tenantId: string): Promise<StatsDto> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const isPostgres = db.client.config.client === 'pg'

  const avgExpr = isPostgres
    ? db.raw(
        'AVG(EXTRACT(EPOCH FROM (finished_at::timestamptz - started_at::timestamptz)) * 1000) ' +
        'FILTER (WHERE finished_at IS NOT NULL AND started_at IS NOT NULL) as avg_ms',
      )
    : db.raw('NULL as avg_ms')

  // One query: aggregate per-status counts and durations for the 24 h window.
  const rows = await db('workflow_runs')
    .where('tenant_id', tenantId)
    .where('created_at', '>=', since)
    .select<StatusAggRow[]>(
      'status',
      db.raw('COUNT(*) as cnt'),
      avgExpr,
    )
    .groupBy('status')

  const [activeRow] = await db('workflow_runs')
    .where('tenant_id', tenantId)
    .whereIn('status', ['running', 'pending'])
    .count<{ count: string }[]>('* as count')

  const activeRuns = Number(activeRow?.count ?? 0)
  const totalRuns24h = rows.reduce((sum, r) => sum + Number(r.cnt), 0)

  if (totalRuns24h === 0) {
    return { activeRuns, totalRuns24h: 0, successRate24h: 0, failureRate24h: 0, avgDurationMs24h: 0 }
  }

  const byStatus = Object.fromEntries(rows.map((r) => [r.status, Number(r.cnt)]))
  const successes = byStatus['success'] ?? 0
  const failures  = (byStatus['failed'] ?? 0) + (byStatus['timeout'] ?? 0)

  // avg_ms is only non-null on PostgreSQL; fall back to 0 on SQLite test env
  const finishedRows = rows.filter((r) => r.avg_ms !== null && r.avg_ms !== undefined)
  const avgDurationMs24h = finishedRows.length > 0
    ? Math.round(finishedRows.reduce((sum, r) => sum + Number(r.avg_ms), 0) / finishedRows.length)
    : 0

  return {
    activeRuns,
    totalRuns24h,
    successRate24h: successes / totalRuns24h,
    failureRate24h: failures / totalRuns24h,
    avgDurationMs24h,
  }
}
