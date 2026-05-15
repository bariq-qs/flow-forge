import { Badge } from '@/components/ui/badge'
import type { RunStatus } from '../../types/run.types'

const variantMap: Record<RunStatus, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  success:   'default',
  running:   'secondary',
  failed:    'destructive',
  timeout:   'destructive',
  cancelled: 'outline',
  pending:   'outline',
}

const labelMap: Record<RunStatus, string> = {
  success:   'Success',
  running:   'Running',
  failed:    'Failed',
  timeout:   'Timeout',
  cancelled: 'Cancelled',
  pending:   'Pending',
}

interface Props {
  status: RunStatus
}

export function RunStatusBadge({ status }: Props) {
  return (
    <Badge variant={variantMap[status]} className={status === 'running' ? 'animate-pulse' : ''}>
      {labelMap[status]}
    </Badge>
  )
}
