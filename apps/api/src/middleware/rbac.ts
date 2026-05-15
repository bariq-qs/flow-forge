import type { FastifyRequest, FastifyReply, preHandlerHookHandler } from 'fastify'
import { HTTP_STATUS } from '../pkg/constant'
import { errorResponse } from '../pkg/response'
import type { Role } from '../pkg/constant'

export function checkRole(...allowedRoles: Role[]): preHandlerHookHandler {
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!req.user) {
      reply.status(HTTP_STATUS.UNAUTHORIZED).send(errorResponse('Not authenticated'))
      return
    }

    if (!allowedRoles.includes(req.user.role)) {
      reply
        .status(HTTP_STATUS.FORBIDDEN)
        .send(errorResponse(`Access denied. Required role: ${allowedRoles.join(' or ')}`))
    }
  }
}
