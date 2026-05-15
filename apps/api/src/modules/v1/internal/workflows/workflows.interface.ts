export interface WorkflowRow {
  id: string
  tenant_id: string
  name: string
  description: string | null
  current_version_id: string | null
  created_by: string
  created_at: string
  updated_at: string
}

export interface WorkflowVersionRow {
  id: string
  workflow_id: string
  tenant_id: string
  version: number
  definition: string   // JSON string
  created_by: string
  created_at: string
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
  definition: unknown
  createdAt: string
}
