import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as runsApi from '../services/api/runs.api'

export const runKeys = {
  all: ['runs'] as const,
  byWorkflow: (workflowId: string, params?: object) => [...runKeys.all, workflowId, params] as const,
  detail: (runId: string) => [...runKeys.all, 'detail', runId] as const,
}

export function useRuns(workflowId: string, params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: runKeys.byWorkflow(workflowId, params),
    queryFn: () => runsApi.listRuns(workflowId, params),
    enabled: !!workflowId,
  })
}

export function useRun(runId: string) {
  return useQuery({
    queryKey: runKeys.detail(runId),
    queryFn: () => runsApi.getRun(runId),
    enabled: !!runId,
  })
}

export function useCancelRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (runId: string) => runsApi.cancelRun(runId),
    onSuccess: (_data, runId) => qc.invalidateQueries({ queryKey: runKeys.detail(runId) }),
  })
}

export function useAnalyzeRun() {
  return useMutation({
    mutationFn: (runId: string) => runsApi.analyzeRun(runId),
  })
}
