import type { FastifyRequest, FastifyReply } from 'fastify'
import { HTTP_STATUS } from '../pkg/constant'
import { errorResponse } from '../pkg/response'

export async function validatePaginationMiddleware(
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = req.query as Record<string, unknown>

  if (query.limit !== undefined) {
    const limit = Number(query.limit)
    if (isNaN(limit) || limit < 1 || limit > 100) {
      reply
        .status(HTTP_STATUS.BAD_REQUEST)
        .send(errorResponse('Query param "limit" must be between 1 and 100'))
      return
    }
  }

  if (query.page !== undefined) {
    const page = Number(query.page)
    if (isNaN(page) || page < 1) {
      reply
        .status(HTTP_STATUS.BAD_REQUEST)
        .send(errorResponse('Query param "page" must be a positive integer'))
    }
  }
}
