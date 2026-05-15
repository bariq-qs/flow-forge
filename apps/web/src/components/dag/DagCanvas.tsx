import ReactFlow, { Background, Controls, MiniMap } from 'reactflow'
import 'reactflow/dist/style.css'
import { StepNode } from './StepNode'
import { dagToFlow } from '../../utils/dag.utils'
import { useRunStore } from '../../store/run.store'
import type { DagDefinition } from '../../types/workflow.types'

const nodeTypes = { stepNode: StepNode }

interface Props {
  dag: DagDefinition
  live?: boolean
}

export function DagCanvas({ dag, live = false }: Props) {
  const liveSteps = useRunStore((s) => (live ? s.steps : {}))
  const { nodes, edges } = dagToFlow(dag, liveSteps)

  return (
    <div className="w-full h-[480px] border rounded-lg overflow-hidden bg-gray-50">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
      >
        <Background color="#e2e8f0" gap={20} />
        <Controls showInteractive={false} />
        <MiniMap nodeColor={(n) => {
          const status = (n.data as { liveStatus?: string }).liveStatus
          if (status === 'success') return '#22c55e'
          if (status === 'failed')  return '#ef4444'
          if (status === 'running') return '#3b82f6'
          return '#cbd5e1'
        }} />
      </ReactFlow>
    </div>
  )
}
