import { useParams, Link } from 'react-router-dom'
import { RiArrowLeftLine, RiStopCircleLine } from 'react-icons/ri'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { DagCanvas } from '../components/dag/DagCanvas'
import { RunStatusBadge } from '../components/run/RunStatusBadge'
import { StepTimeline } from '../components/run/StepTimeline'
import { FailureAnalysisCard } from '../components/run/FailureAnalysisCard'
import { useRun, useCancelRun } from '../hooks/useRuns'
import { useWorkflow, useWorkflowVersions } from '../hooks/useWorkflows'
import { useRunStream } from '../hooks/useRunStream'
import { useRunStore } from '../store/run.store'
import type { RunStatus } from '../types/run.types'
import { formatDistanceStrict } from 'date-fns'

export function RunDetailPage() {
  const { runId } = useParams<{ runId: string }>()
  const { data: run, isLoading } = useRun(runId!)
  const { mutate: cancel, isPending: cancelling } = useCancelRun()

  const isActive = run?.status === 'running' || run?.status === 'pending'
  useRunStream(isActive ? runId! : null)

  const liveSteps = useRunStore((s) => s.steps)
  const liveStatus = useRunStore((s) => s.runStatus)

  const { data: workflow } = useWorkflow(run?.workflowId ?? '')
  const { data: versions } = useWorkflowVersions(run?.workflowId ?? '')

  const displayStatus = (liveStatus ?? run?.status ?? 'pending') as RunStatus
  const currentDag = versions?.find((v) => v.id === run?.versionId)?.definition

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-[480px] w-full" />
      </div>
    )
  }

  if (!run) return <p className="text-muted-foreground">Run not found.</p>

  const duration = run.startedAt && run.finishedAt
    ? formatDistanceStrict(new Date(run.finishedAt), new Date(run.startedAt))
    : run.startedAt ? 'Running…' : '—'

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link to={workflow ? `/workflows/${workflow.id}` : '/workflows'}>
            <RiArrowLeftLine />
          </Link>
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold font-mono">{runId!.slice(0, 8)}…</h1>
            <RunStatusBadge status={displayStatus} />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {workflow?.name} · {run.trigger} trigger · {duration}
          </p>
        </div>
        {isActive && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => cancel(runId!)}
            disabled={cancelling}
          >
            <RiStopCircleLine className="mr-1" /> Cancel
          </Button>
        )}
      </div>

      {currentDag && (
        <DagCanvas dag={currentDag} live={isActive} />
      )}

      <Separator />

      <div>
        <h2 className="text-sm font-semibold mb-3">Step Results</h2>
        <StepTimeline steps={run.steps ?? []} liveSteps={liveSteps} />
      </div>

      {run.error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-semibold text-red-700">Run Error</p>
          <p className="text-sm font-mono text-red-600 mt-1">{run.error}</p>
        </div>
      )}

      {(displayStatus === 'failed' || displayStatus === 'timeout') && (
        <FailureAnalysisCard runId={runId!} />
      )}
    </div>
  )
}
