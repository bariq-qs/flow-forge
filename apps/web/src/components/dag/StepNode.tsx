import { memo } from 'react'
import { Handle, Position } from 'reactflow'
import type { NodeProps } from 'reactflow'
import { RiLoader4Line, RiCheckLine, RiCloseLine, RiSkipForwardLine } from 'react-icons/ri'
import type { DagStep } from '../../types/workflow.types'
import type { StepStatus } from '../../types/run.types'

interface StepNodeData {
  step: DagStep
  liveStatus?: StepStatus
}

const statusConfig: Record<StepStatus, { border: string; bg: string; icon: React.ReactNode }> = {
  pending: { border: 'border-gray-300', bg: 'bg-white', icon: null },
  running: { border: 'border-blue-500', bg: 'bg-blue-50', icon: <RiLoader4Line className="animate-spin text-blue-500" /> },
  success: { border: 'border-green-500', bg: 'bg-green-50', icon: <RiCheckLine className="text-green-600" /> },
  failed:  { border: 'border-red-500',   bg: 'bg-red-50',   icon: <RiCloseLine className="text-red-600" /> },
  skipped: { border: 'border-yellow-400', bg: 'bg-yellow-50', icon: <RiSkipForwardLine className="text-yellow-500" /> },
}

const stepTypeColor: Record<string, string> = {
  http:      'bg-blue-100 text-blue-700',
  script:    'bg-purple-100 text-purple-700',
  delay:     'bg-gray-100 text-gray-600',
  condition: 'bg-orange-100 text-orange-700',
}

export const StepNode = memo(function StepNode({ data }: NodeProps<StepNodeData>) {
  const status = data.liveStatus ?? 'pending'
  const { border, bg, icon } = statusConfig[status]

  return (
    <div className={`rounded-lg border-2 p-3 min-w-[160px] shadow-sm transition-colors duration-300 ${border} ${bg}`}>
      <Handle type="target" position={Position.Top} className="!bg-gray-400" />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-gray-800 truncate flex-1">{data.step?.name ?? data.step?.id}</p>
        {icon && <span className="shrink-0">{icon}</span>}
      </div>
      <span className={`mt-1 inline-block text-xs px-1.5 py-0.5 rounded font-mono ${stepTypeColor[data.step?.type] ?? 'bg-gray-100 text-gray-600'}`}>
        {data.step?.type}
      </span>
      <Handle type="source" position={Position.Bottom} className="!bg-gray-400" />
    </div>
  )
})
