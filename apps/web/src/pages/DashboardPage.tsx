import { RiPlayCircleLine, RiCheckboxCircleLine, RiCloseCircleLine, RiTimerLine } from 'react-icons/ri'
import { MetricCard } from '../components/health/MetricCard'
import { useDashboardStats } from '../hooks/useDashboardStats'

export function DashboardPage() {
  const { data: stats, isLoading } = useDashboardStats()

  const successPct = stats ? `${(stats.successRate24h * 100).toFixed(1)}%` : undefined
  const failPct    = stats ? `${(stats.failureRate24h * 100).toFixed(1)}%` : undefined
  const avgSec     = stats ? `${(stats.avgDurationMs24h / 1000).toFixed(1)}s` : undefined

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">System health — last 24 hours</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Active Runs"
          value={stats?.activeRuns}
          icon={<RiPlayCircleLine size={20} className="text-blue-500" />}
          loading={isLoading}
        />
        <MetricCard
          title="Total Runs (24h)"
          value={stats?.totalRuns24h}
          icon={<RiTimerLine size={20} />}
          loading={isLoading}
        />
        <MetricCard
          title="Success Rate"
          value={successPct}
          subtitle={`${stats?.totalRuns24h ?? 0} total`}
          icon={<RiCheckboxCircleLine size={20} className="text-green-500" />}
          loading={isLoading}
        />
        <MetricCard
          title="Failure Rate"
          value={failPct}
          subtitle={`Avg ${avgSec ?? '—'} / run`}
          icon={<RiCloseCircleLine size={20} className="text-red-500" />}
          loading={isLoading}
        />
      </div>
    </div>
  )
}
