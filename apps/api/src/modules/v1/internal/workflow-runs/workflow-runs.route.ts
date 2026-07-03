import type { FastifyInstance } from 'fastify'
import { triggerHandler, listRunsHandler, getRunHandler, cancelRunHandler, analyzeRunHandler } from './workflow-runs.handler'
import { verifyTokenMiddleware } from '../../../../middleware/token'
import { tenantMiddleware } from '../../../../middleware/tenant'
import { checkRole } from '../../../../middleware/rbac'
import { strictRateLimit } from '../../../../middleware/rate-limit'

const auth = [verifyTokenMiddleware, tenantMiddleware]
const security = [{ bearerAuth: [] }]

export default async function workflowRunRoutes(app: FastifyInstance): Promise<void> {
  app.post<{ Params: { id: string } }>(
    '/api/v1/workflows/:id/trigger',
    { preHandler: [...auth, checkRole('admin', 'editor')], schema: { tags: ['Runs'], security } },
    triggerHandler,
  )

  app.get<{ Params: { id: string } }>(
    '/api/v1/workflows/:id/runs',
    { preHandler: auth, schema: { tags: ['Runs'], security } },
    listRunsHandler,
  )

  app.get<{ Params: { runId: string } }>(
    '/api/v1/runs/:runId',
    { preHandler: auth, schema: { tags: ['Runs'], security } },
    getRunHandler,
  )

  app.post<{ Params: { runId: string } }>(
    '/api/v1/runs/:runId/cancel',
    { preHandler: [...auth, checkRole('admin', 'editor')], schema: { tags: ['Runs'], security } },
    cancelRunHandler,
  )

  app.post<{ Params: { runId: string } }>(
    '/api/v1/runs/:runId/analyze',
    { preHandler: auth, config: { rateLimit: strictRateLimit }, schema: { tags: ['Runs'], security } },
    analyzeRunHandler,
  )
}
