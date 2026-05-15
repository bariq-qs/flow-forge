import { apiClient } from './client'
import type { ApiResponse, PaginatedResponse } from '../../types/api.types'
import type { RunDto } from '../../types/run.types'

export async function triggerRun(workflowId: string): Promise<RunDto> {
  const res = await apiClient.post<ApiResponse<RunDto>>(`/v1/workflows/${workflowId}/trigger`)
  return res.data.data!
}

export async function listRuns(
  workflowId: string,
  params?: { page?: number; limit?: number },
): Promise<PaginatedResponse<RunDto>> {
  const res = await apiClient.get<PaginatedResponse<RunDto>>(
    `/v1/workflows/${workflowId}/runs`,
    { params },
  )
  return res.data
}

export async function getRun(runId: string): Promise<RunDto> {
  const res = await apiClient.get<ApiResponse<RunDto>>(`/v1/runs/${runId}`)
  return res.data.data!
}

export async function cancelRun(runId: string): Promise<RunDto> {
  const res = await apiClient.post<ApiResponse<RunDto>>(`/v1/runs/${runId}/cancel`)
  return res.data.data!
}
