import type { DagDefinition } from '../../interface/workflow.interface'

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

export class CycleError extends Error {
  constructor(public readonly cyclePath: string[]) {
    super(`Cycle detected in workflow DAG: ${cyclePath.join(' → ')}`)
    this.name = 'CycleError'
  }
}

export function validateDAG(dag: DagDefinition): void {
  const stepIds = new Set<string>()

  // No duplicate step IDs
  for (const step of dag.steps) {
    if (stepIds.has(step.id)) {
      throw new ValidationError(`Duplicate step id: "${step.id}"`)
    }
    stepIds.add(step.id)
  }

  // All edge endpoints must reference existing steps
  for (const edge of dag.edges) {
    if (!stepIds.has(edge.from)) {
      throw new ValidationError(`Edge references unknown step id: "${edge.from}"`)
    }
    if (!stepIds.has(edge.to)) {
      throw new ValidationError(`Edge references unknown step id: "${edge.to}"`)
    }
    if (edge.from === edge.to) {
      throw new ValidationError(`Self-loop detected on step: "${edge.from}"`)
    }
  }

  // Cycle detection via DFS (also catches the case where every step has an incoming edge)
  detectCycle(dag)

  // At least one entry point (step with no incoming edges)
  const hasIncoming = new Set(dag.edges.map((e) => e.to))
  const entryPoints = dag.steps.filter((s) => !hasIncoming.has(s.id))
  if (entryPoints.length === 0) {
    throw new ValidationError('Workflow has no entry point — every step has an incoming edge')
  }
}

function detectCycle(dag: DagDefinition): void {
  const adjacency = buildAdjacency(dag)

  // white = 0, gray = 1 (in stack), black = 2 (done)
  const color = new Map<string, 0 | 1 | 2>()
  const parent = new Map<string, string | null>()

  for (const step of dag.steps) {
    color.set(step.id, 0)
    parent.set(step.id, null)
  }

  function dfs(node: string): void {
    color.set(node, 1)

    for (const neighbor of adjacency.get(node) ?? []) {
      if (color.get(neighbor) === 1) {
        // Back edge — reconstruct cycle path
        const path: string[] = [neighbor, node]
        let cur: string | null | undefined = parent.get(node)
        while (cur && cur !== neighbor) {
          path.push(cur)
          cur = parent.get(cur)
        }
        path.push(neighbor)
        throw new CycleError(path.reverse())
      }
      if (color.get(neighbor) === 0) {
        parent.set(neighbor, node)
        dfs(neighbor)
      }
    }

    color.set(node, 2)
  }

  for (const step of dag.steps) {
    if (color.get(step.id) === 0) {
      dfs(step.id)
    }
  }
}

function buildAdjacency(dag: DagDefinition): Map<string, string[]> {
  const adj = new Map<string, string[]>()
  for (const step of dag.steps) {
    adj.set(step.id, [])
  }
  for (const edge of dag.edges) {
    adj.get(edge.from)!.push(edge.to)
  }
  return adj
}
