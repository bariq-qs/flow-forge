import type { FastifyRequest, FastifyReply } from 'fastify'
import { triggerRun, listRuns, getRun, cancelRun, analyzeRunFailure } from './workflow-runs.repository'
import { successResponse, paginationResponse } from '../../../../pkg/response'
import { HTTP_STATUS } from '../../../../pkg/constant'

export async function triggerHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const run = await triggerRun(req.tenantId, req.params.id, 'manual')
  reply.status(HTTP_STATUS.CREATED).send(successResponse(run, 'Workflow triggered'))
}

export async function listRunsHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const result = await listRuns(req.tenantId, req.params.id, req.query as Record<string, unknown>)
  reply.send(
    paginationResponse(result.data, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.totalPages,
    }),
  )
}

export async function getRunHandler(
  req: FastifyRequest<{ Params: { runId: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const run = await getRun(req.tenantId, req.params.runId)
  reply.send(successResponse(run))
}

export async function analyzeRunHandler(
  req: FastifyRequest<{ Params: { runId: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const analysis = await analyzeRunFailure(req.tenantId, req.params.runId)
  reply.send(successResponse(analysis))
}

export async function cancelRunHandler(
  req: FastifyRequest<{ Params: { runId: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const run = await cancelRun(req.tenantId, req.params.runId)
  reply.send(successResponse(run, 'Run cancelled'))
}
