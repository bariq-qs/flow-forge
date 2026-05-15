import type { FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { listSchedules, createSchedule, updateSchedule, deleteSchedule } from './schedules.repository'
import { successResponse, errorResponse } from '../../../../pkg/response'
import { HTTP_STATUS } from '../../../../pkg/constant'

const createSchema = z.object({
  cronExpression: z.string().min(1),
})

const updateSchema = z.object({
  cronExpression: z.string().optional(),
  enabled: z.boolean().optional(),
})

export async function listHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const schedules = await listSchedules(req.tenantId, req.params.id)
  reply.send(successResponse(schedules))
}

export async function createHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    reply.status(HTTP_STATUS.BAD_REQUEST).send(errorResponse(parsed.error.issues[0].message))
    return
  }
  const schedule = await createSchedule(req.tenantId, req.params.id, parsed.data.cronExpression)
  reply.status(HTTP_STATUS.CREATED).send(successResponse(schedule, 'Schedule created'))
}

export async function updateHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  const parsed = updateSchema.safeParse(req.body)
  if (!parsed.success) {
    reply.status(HTTP_STATUS.BAD_REQUEST).send(errorResponse(parsed.error.issues[0].message))
    return
  }
  const schedule = await updateSchedule(req.tenantId, req.params.id, parsed.data)
  reply.send(successResponse(schedule, 'Schedule updated'))
}

export async function deleteHandler(
  req: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
): Promise<void> {
  await deleteSchedule(req.tenantId, req.params.id)
  reply.status(HTTP_STATUS.NO_CONTENT).send()
}
