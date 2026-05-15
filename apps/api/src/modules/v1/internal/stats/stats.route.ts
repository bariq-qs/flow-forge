import type { FastifyInstance } from 'fastify'
import { statsHandler } from './stats.handler'
import { verifyTokenMiddleware } from '../../../../middleware/token'
import { tenantMiddleware } from '../../../../middleware/tenant'

export default async function statsRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/api/v1/stats',
    {
      preHandler: [verifyTokenMiddleware, tenantMiddleware],
      schema: { tags: ['Stats'], security: [{ bearerAuth: [] }] },
    },
    statsHandler,
  )
}
