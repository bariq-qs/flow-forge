import { useQuery } from '@tanstack/react-query'
import { getDashboardStats } from '../services/api/stats.api'

export function useDashboardStats() {
  return useQuery({
    queryKey: ['stats'],
    queryFn: getDashboardStats,
    refetchInterval: 10_000,
    staleTime: 5_000,
  })
}
