import type { FastifyRequest, FastifyReply } from 'fastify'
import { HTTP_STATUS } from '../pkg/constant'
import { errorResponse } from '../pkg/response'

export async function tenantMiddleware(
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (!req.user?.tenantId) {
    reply.status(HTTP_STATUS.UNAUTHORIZED).send(errorResponse('Tenant context missing from token'))
    return
  }
  req.tenantId = req.user.tenantId
}
