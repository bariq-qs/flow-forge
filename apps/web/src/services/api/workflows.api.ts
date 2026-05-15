import { apiClient } from './client'
import type { ApiResponse, PaginatedResponse } from '../../types/api.types'
import type { WorkflowDto, WorkflowVersionDto, DagDefinition } from '../../types/workflow.types'

export interface WorkflowListParams {
  page?: number
  limit?: number
  name?: string
}

export async function listWorkflows(params?: WorkflowListParams): Promise<PaginatedResponse<WorkflowDto>> {
  const res = await apiClient.get<PaginatedResponse<WorkflowDto>>('/v1/workflows', { params })
  return res.data
}

export async function getWorkflow(id: string): Promise<WorkflowDto> {
  const res = await apiClient.get<ApiResponse<WorkflowDto>>(`/v1/workflows/${id}`)
  return res.data.data!
}

export async function createWorkflow(body: {
  name: string
  description?: string
  definition: DagDefinition
}): Promise<WorkflowDto> {
  const res = await apiClient.post<ApiResponse<WorkflowDto>>('/v1/workflows', body)
  return res.data.data!
}

export async function updateWorkflow(
  id: string,
  body: { name?: string; description?: string; definition?: DagDefinition },
): Promise<WorkflowDto> {
  const res = await apiClient.put<ApiResponse<WorkflowDto>>(`/v1/workflows/${id}`, body)
  return res.data.data!
}

export async function deleteWorkflow(id: string): Promise<void> {
  await apiClient.delete(`/v1/workflows/${id}`)
}

export async function listVersions(id: string): Promise<WorkflowVersionDto[]> {
  const res = await apiClient.get<ApiResponse<WorkflowVersionDto[]>>(`/v1/workflows/${id}/versions`)
  return res.data.data!
}

export async function rollbackWorkflow(id: string, versionId: string): Promise<WorkflowDto> {
  const res = await apiClient.post<ApiResponse<WorkflowDto>>(`/v1/workflows/${id}/rollback`, { versionId })
  return res.data.data!
}
