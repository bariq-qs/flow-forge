import { apiClient } from './client'
import type { ApiResponse } from '../../types/api.types'
import type { StatsDto } from '../../types/stats.types'

export async function getDashboardStats(): Promise<StatsDto> {
  const res = await apiClient.get<ApiResponse<StatsDto>>('/v1/stats')
  return res.data.data!
}
