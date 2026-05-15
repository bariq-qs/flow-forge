import { ScrollArea } from '@/components/ui/scroll-area'
import { RiCheckLine, RiCloseLine, RiLoader4Line, RiSkipForwardLine, RiTimeLine } from 'react-icons/ri'
import { formatDistanceStrict } from 'date-fns'
import type { StepRunDto } from '../../types/run.types'
import type { LiveStepState } from '../../store/run.store'

interface Props {
  steps: StepRunDto[]
  liveSteps?: Record<string, LiveStepState>
}

const statusIcon: Record<string, React.ReactNode> = {
  success: <RiCheckLine className="text-green-600 shrink-0" size={18} />,
  failed:  <RiCloseLine className="text-red-600 shrink-0" size={18} />,
  running: <RiLoader4Line className="text-blue-500 animate-spin shrink-0" size={18} />,
  skipped: <RiSkipForwardLine className="text-yellow-500 shrink-0" size={18} />,
  pending: <RiTimeLine className="text-gray-400 shrink-0" size={18} />,
}

const statusBorder: Record<string, string> = {
  success: 'border-green-200 bg-green-50',
  failed:  'border-red-200 bg-red-50',
  running: 'border-blue-200 bg-blue-50',
  skipped: 'border-yellow-200 bg-yellow-50',
  pending: 'border-gray-200 bg-white',
}

function getDuration(step: StepRunDto | LiveStepState): string {
  if ('durationMs' in step && step.durationMs) {
    return `${(step.durationMs / 1000).toFixed(2)}s`
  }
  if ('startedAt' in step && 'finishedAt' in step && step.startedAt && step.finishedAt) {
    return formatDistanceStrict(new Date(step.finishedAt), new Date(step.startedAt))
  }
  return ''
}

export function StepTimeline({ steps, liveSteps = {} }: Props) {
  const allStepIds = [
    ...new Set([...steps.map((s) => s.stepId), ...Object.keys(liveSteps)]),
  ]

  if (allStepIds.length === 0) {
    return <p className="text-sm text-muted-foreground py-4 text-center">No step data yet.</p>
  }

  return (
    <ScrollArea className="h-72 pr-4">
      <div className="space-y-2">
        {allStepIds.map((stepId) => {
          const db = steps.find((s) => s.stepId === stepId)
          const live = liveSteps[stepId]
          const status = live?.status ?? db?.status ?? 'pending'
          const name = db?.stepName ?? stepId
          const error = live?.error ?? db?.error
          const duration = db ? getDuration(db) : live?.durationMs ? `${(live.durationMs / 1000).toFixed(2)}s` : ''

          return (
            <div
              key={stepId}
              className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${statusBorder[status] ?? statusBorder.pending}`}
            >
              {statusIcon[status] ?? statusIcon.pending}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium truncate">{name}</p>
                  {duration && <span className="text-xs text-muted-foreground shrink-0">{duration}</span>}
                </div>
                {error && (
                  <p className="text-xs text-red-600 mt-1 font-mono truncate">{error}</p>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </ScrollArea>
  )
}
