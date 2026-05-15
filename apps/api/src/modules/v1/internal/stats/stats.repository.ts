import { db } from '../../../../config/database'

export interface StatsDto {
  activeRuns: number
  totalRuns24h: number
  successRate24h: number
  failureRate24h: number
  avgDurationMs24h: number
}

export async function getStats(tenantId: string): Promise<StatsDto> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const [activeRow] = await db('workflow_runs')
    .where({ tenant_id: tenantId })
    .whereIn('status', ['running', 'pending'])
    .count('* as count')
  const activeRuns = Number((activeRow as { count: string }).count)

  const rows = await db('workflow_runs')
    .where('tenant_id', tenantId)
    .where('created_at', '>=', since)
    .select<{ status: string; started_at: string | null; finished_at: string | null }[]>(
      'status', 'started_at', 'finished_at',
    )

  const totalRuns24h = rows.length
  if (totalRuns24h === 0) {
    return { activeRuns, totalRuns24h: 0, successRate24h: 0, failureRate24h: 0, avgDurationMs24h: 0 }
  }

  const successes = rows.filter((r) => r.status === 'success').length
  const failures  = rows.filter((r) => r.status === 'failed' || r.status === 'timeout').length

  const durations = rows
    .filter((r) => r.started_at && r.finished_at)
    .map((r) => new Date(r.finished_at!).getTime() - new Date(r.started_at!).getTime())

  const avgDurationMs24h = durations.length > 0
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : 0

  return {
    activeRuns,
    totalRuns24h,
    successRate24h: successes / totalRuns24h,
    failureRate24h: failures / totalRuns24h,
    avgDurationMs24h,
  }
}
