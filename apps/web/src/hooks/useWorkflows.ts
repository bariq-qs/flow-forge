import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as workflowsApi from '../services/api/workflows.api'
import * as runsApi from '../services/api/runs.api'
import type { WorkflowListParams } from '../services/api/workflows.api'
import type { WorkflowDto, DagDefinition } from '../types/workflow.types'
import type { PaginatedResponse } from '../types/api.types'

export const workflowKeys = {
  all: ['workflows'] as const,
  list: (params?: WorkflowListParams) => [...workflowKeys.all, 'list', params] as const,
  detail: (id: string) => [...workflowKeys.all, 'detail', id] as const,
  versions: (id: string) => [...workflowKeys.all, 'versions', id] as const,
}

export function useWorkflows(params?: WorkflowListParams) {
  return useQuery<PaginatedResponse<WorkflowDto>>({
    queryKey: workflowKeys.list(params),
    queryFn: () => workflowsApi.listWorkflows(params),
  })
}

export function useWorkflow(id: string) {
  return useQuery<WorkflowDto>({
    queryKey: workflowKeys.detail(id),
    queryFn: () => workflowsApi.getWorkflow(id),
    enabled: !!id,
  })
}

export function useWorkflowVersions(id: string) {
  return useQuery({
    queryKey: workflowKeys.versions(id),
    queryFn: () => workflowsApi.listVersions(id),
    enabled: !!id,
  })
}

export function useCreateWorkflow() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; description?: string; definition: DagDefinition }) =>
      workflowsApi.createWorkflow(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: workflowKeys.all }),
  })
}

export function useUpdateWorkflow(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { name?: string; description?: string; definition?: DagDefinition }) =>
      workflowsApi.updateWorkflow(id, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: workflowKeys.detail(id) })
      qc.invalidateQueries({ queryKey: workflowKeys.versions(id) })
    },
  })
}

export function useDeleteWorkflow() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => workflowsApi.deleteWorkflow(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: workflowKeys.all })
      const prev = qc.getQueryData<PaginatedResponse<WorkflowDto>>(workflowKeys.list())
      if (prev?.data) {
        qc.setQueryData(workflowKeys.list(), {
          ...prev,
          data: prev.data.filter((w) => w.id !== id),
        })
      }
      return { prev }
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(workflowKeys.list(), ctx.prev)
    },
    onSettled: () => qc.invalidateQueries({ queryKey: workflowKeys.all }),
  })
}

export function useRollbackWorkflow(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (versionId: string) => workflowsApi.rollbackWorkflow(id, versionId),
    onSuccess: () => qc.invalidateQueries({ queryKey: workflowKeys.detail(id) }),
  })
}

export function useTriggerWorkflow() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (workflowId: string) => runsApi.triggerRun(workflowId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['runs'] }),
  })
}
