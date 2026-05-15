export interface ScheduleRow {
  id: string
  workflow_id: string
  tenant_id: string
  cron_expression: string
  enabled: boolean
  last_run_at: string | null
  created_at: string
  updated_at: string
}

export interface ScheduleDto {
  id: string
  workflowId: string
  cronExpression: string
  enabled: boolean
  lastRunAt: string | null
  createdAt: string
}
