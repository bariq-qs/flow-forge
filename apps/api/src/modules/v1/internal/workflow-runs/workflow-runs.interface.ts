export interface RunRow {
  id: string
  workflow_id: string
  tenant_id: string
  version_id: string
  status: string
  trigger: string
  error: string | null
  started_at: string | null
  finished_at: string | null
  created_at: string
}

export interface StepRunRow {
  id: string
  run_id: string
  tenant_id: string
  step_id: string
  step_name: string
  status: string
  output: string | null
  error: string | null
  attempts: number
  started_at: string | null
  finished_at: string | null
}

export interface RunDto {
  id: string
  workflowId: string
  versionId: string
  status: string
  trigger: string
  error: string | null
  startedAt: string | null
  finishedAt: string | null
  createdAt: string
}

export interface StepRunDto {
  id: string
  stepId: string
  stepName: string
  status: string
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
