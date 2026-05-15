import type { FastifyRequest, FastifyReply } from 'fastify'
import { successResponse } from '../../pkg/response'

export async function healthHandler(_req: FastifyRequest, reply: FastifyReply): Promise<void> {
  reply.send(successResponse({ status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' }))
}
