import type { FastifyRequest, FastifyReply } from 'fastify'
import { extractBearerToken, verifyToken } from '../pkg/jwt'
import { HTTP_STATUS } from '../pkg/constant'
import { errorResponse } from '../pkg/response'

export async function verifyTokenMiddleware(
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const token = extractBearerToken(req.headers.authorization)

  if (!token) {
    reply.status(HTTP_STATUS.UNAUTHORIZED).send(errorResponse('Missing or invalid Authorization header'))
    return
  }

  try {
    req.user = verifyToken(token)
  } catch {
    reply.status(HTTP_STATUS.UNAUTHORIZED).send(errorResponse('Invalid or expired token'))
  }
}
