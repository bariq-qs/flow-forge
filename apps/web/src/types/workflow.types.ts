export type StepType = 'http' | 'script' | 'delay' | 'condition'

export interface DagStep {
  id: string
  type: StepType
  name: string
  config: Record<string, unknown>
  retry?: {
    maxRetries: number
    initialDelayMs: number
    maxDelayMs: number
    multiplier: number
  }
}

export interface DagEdge {
  from: string
  to: string
  condition?: string
}

export interface DagDefinition {
  steps: DagStep[]
  edges: DagEdge[]
  timeout?: number
}

export interface WorkflowDto {
  id: string
  name: string
  description: string | null
  currentVersionId: string | null
  createdAt: string
  updatedAt: string
}

export interface WorkflowVersionDto {
  id: string
  workflowId: string
  version: number
  definition: DagDefinition
  createdBy: string
  createdAt: string
}
