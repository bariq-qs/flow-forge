export type StepType = 'http' | 'script' | 'delay' | 'condition'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface HttpConfig {
  url: string
  method: HttpMethod
  headers?: Record<string, string>
  body?: unknown
  timeoutMs?: number
}

export interface ScriptConfig {
  code: string
  timeoutMs?: number
}

export interface DelayConfig {
  ms: number
}

export interface ConditionConfig {
  expression: string
  branches: Record<string, string>  // label → next step id
}

export type StepConfig = HttpConfig | ScriptConfig | DelayConfig | ConditionConfig

export interface RetryConfig {
  maxRetries: number
  initialDelay: number
  backoffMultiplier: number
  maxDelay: number
}

export interface DagStep {
  id: string
  type: StepType
  name: string
  config: StepConfig
  retryConfig?: RetryConfig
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

export type RunStatus = 'pending' | 'running' | 'success' | 'failed' | 'timeout' | 'cancelled'
export type StepStatus = 'pending' | 'running' | 'success' | 'failed' | 'skipped'

export interface StepResult {
  stepId: string
  status: StepStatus
  output?: unknown
  error?: string
  startedAt: Date
  finishedAt: Date
  attempts: number
}

export type WorkflowRunResult = Record<string, StepResult>

export interface ExecutionContext {
  runId: string
  workflowId: string
  tenantId: string
  stepOutputs: Record<string, unknown>
}
