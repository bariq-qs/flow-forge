import type { FastifyRequest, FastifyReply } from 'fastify'
import { getStats } from './stats.repository'
import { successResponse } from '../../../../pkg/response'

export async function statsHandler(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const stats = await getStats(req.tenantId)
  reply.send(successResponse(stats))
}
