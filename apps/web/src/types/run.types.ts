export type RunStatus = 'pending' | 'running' | 'success' | 'failed' | 'timeout' | 'cancelled'
export type StepStatus = 'pending' | 'running' | 'success' | 'failed' | 'skipped'

export interface RunDto {
  id: string
  workflowId: string
  versionId: string
  status: RunStatus
  trigger: string
  error: string | null
  startedAt: string | null
  finishedAt: string | null
  createdAt: string
  steps?: StepRunDto[]
}

export interface StepRunDto {
  id: string
  stepId: string
  stepName: string
  status: StepStatus
  output: unknown
  error: string | null
  attempts: number
  startedAt: string | null
  finishedAt: string | null
}

export interface FailureAnalysisDto {
  runId: string
  stepId: string
  stepName: string
  diagnosis: string
  suggestedFix: string
  confidence: 'low' | 'medium' | 'high'
}

export type WsEventType =
  | 'run:start'
  | 'run:success'
  | 'run:failed'
  | 'run:timeout'
  | 'step:start'
  | 'step:success'
  | 'step:failed'

export interface WsMessage {
  type: WsEventType
  payload: Record<string, unknown>
}
