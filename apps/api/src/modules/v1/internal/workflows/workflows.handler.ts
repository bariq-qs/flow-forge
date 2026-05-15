import type { FastifyRequest, FastifyReply } from 'fastify'
import {
  createWorkflowSchema,
  updateWorkflowSchema,
  rollbackSchema,
  listQuerySchema,
} from './workflows.validation'
import {
  listWorkflows,
  getWorkflow,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
  listVersions,
  rollbackWorkflow,
} from './workflows.repository'
import { successResponse, paginationResponse, errorResponse } from '../../../../pkg/response'
import { HTTP_STATUS } from '../../../../pkg/constant'

export async function listHandler(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const parsed = listQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    reply.status(HTTP_STATUS.BAD_REQUEST).send(errorResponse(parsed.error.issues[0].message))
    return
  }
  const result = await listWorkflows(req.tenantId, parsed.data)
  reply.send(
    paginationResponse(result.data, {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.totalPages,
    }),
  )
}

export async function getHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const workflow = await getWorkflow(req.tenantId, req.params.id)
  reply.send(successResponse(workflow))
}

export async function createHandler(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const parsed = createWorkflowSchema.safeParse(req.body)
  if (!parsed.success) {
    reply.status(HTTP_STATUS.BAD_REQUEST).send(errorResponse(parsed.error.issues[0].message))
    return
  }
  const workflow = await createWorkflow(req.tenantId, req.user.sub, parsed.data)
  reply.status(HTTP_STATUS.CREATED).send(successResponse(workflow, 'Workflow created'))
}

export async function updateHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const parsed = updateWorkflowSchema.safeParse(req.body)
  if (!parsed.success) {
    reply.status(HTTP_STATUS.BAD_REQUEST).send(errorResponse(parsed.error.issues[0].message))
    return
  }
  const workflow = await updateWorkflow(req.tenantId, req.user.sub, req.params.id, parsed.data)
  reply.send(successResponse(workflow, 'Workflow updated'))
}

export async function deleteHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  await deleteWorkflow(req.tenantId, req.params.id)
  reply.status(HTTP_STATUS.NO_CONTENT).send()
}

export async function listVersionsHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const versions = await listVersions(req.tenantId, req.params.id)
  reply.send(successResponse(versions))
}

export async function rollbackHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const parsed = rollbackSchema.safeParse(req.body)
  if (!parsed.success) {
    reply.status(HTTP_STATUS.BAD_REQUEST).send(errorResponse(parsed.error.issues[0].message))
    return
  }
  const workflow = await rollbackWorkflow(req.tenantId, req.params.id, parsed.data.versionId)
  reply.send(successResponse(workflow, 'Workflow rolled back'))
}
