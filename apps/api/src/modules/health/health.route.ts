import type { FastifyInstance } from 'fastify'
import { healthHandler } from './health.handler'

export default async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', { schema: { tags: ['Health'] } }, healthHandler)
}
