import type { Node, Edge } from 'reactflow'
import type { DagDefinition } from '../types/workflow.types'
import type { LiveStepState } from '../store/run.store'

const X_GAP = 220
const Y_GAP = 130

export function dagToFlow(
  dag: DagDefinition,
  liveSteps: Record<string, LiveStepState>,
): { nodes: Node[]; edges: Edge[] } {
  if (!dag.steps.length) return { nodes: [], edges: [] }

  const inDegree: Record<string, number> = {}
  const adj: Record<string, string[]> = {}
  for (const s of dag.steps) {
    inDegree[s.id] = 0
    adj[s.id] = []
  }
  for (const e of dag.edges) {
    inDegree[e.to] = (inDegree[e.to] ?? 0) + 1
    adj[e.from] = [...(adj[e.from] ?? []), e.to]
  }

  const layers: string[][] = []
  let queue = dag.steps.filter((s) => inDegree[s.id] === 0).map((s) => s.id)

  while (queue.length > 0) {
    layers.push(queue)
    const next: string[] = []
    for (const id of queue) {
      for (const nxt of adj[id] ?? []) {
        inDegree[nxt]--
        if (inDegree[nxt] === 0) next.push(nxt)
      }
    }
    queue = next
  }

  const stepMap = new Map(dag.steps.map((s) => [s.id, s]))

  const nodes: Node[] = layers.flatMap((layer, li) =>
    layer.map((id, xi) => ({
      id,
      type: 'stepNode',
      position: {
        x: xi * X_GAP - ((layer.length - 1) * X_GAP) / 2,
        y: li * Y_GAP,
      },
      data: {
        step: stepMap.get(id),
        liveStatus: liveSteps[id]?.status,
      },
    })),
  )

  const edges: Edge[] = dag.edges.map((e, i) => ({
    id: `e-${i}-${e.from}-${e.to}`,
    source: e.from,
    target: e.to,
    label: e.condition,
    type: 'smoothstep',
    animated: !!(liveSteps[e.from]?.status === 'running'),
  }))

  return { nodes, edges }
}
