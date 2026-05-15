import type { DagDefinition } from '../../interface/workflow.interface'

/**
 * Kahn's algorithm topological sort.
 * Returns execution layers — each inner array contains step IDs that can run in parallel.
 * Layers must be executed sequentially.
 *
 * Example: [['a'], ['b', 'c'], ['d']]
 *   layer 0: run 'a'
 *   layer 1: run 'b' and 'c' in parallel (both depend only on 'a')
 *   layer 2: run 'd' after both 'b' and 'c' finish
 */
export function sortDAG(dag: DagDefinition): string[][] {
  const inDegree = new Map<string, number>()
  const adjacency = new Map<string, string[]>()

  for (const step of dag.steps) {
    inDegree.set(step.id, 0)
    adjacency.set(step.id, [])
  }

  for (const edge of dag.edges) {
    adjacency.get(edge.from)!.push(edge.to)
    inDegree.set(edge.to, (inDegree.get(edge.to) ?? 0) + 1)
  }

  const layers: string[][] = []
  let currentLayer = dag.steps.filter((s) => inDegree.get(s.id) === 0).map((s) => s.id)

  while (currentLayer.length > 0) {
    layers.push(currentLayer)
    const nextLayer: string[] = []

    for (const nodeId of currentLayer) {
      for (const neighbor of adjacency.get(nodeId) ?? []) {
        const newDegree = (inDegree.get(neighbor) ?? 1) - 1
        inDegree.set(neighbor, newDegree)
        if (newDegree === 0) {
          nextLayer.push(neighbor)
        }
      }
    }

    currentLayer = nextLayer
  }

  return layers
}
