import type { FastifyInstance } from 'fastify'
import { listHandler, createHandler, updateHandler, deleteHandler } from './schedules.handler'
import { verifyTokenMiddleware } from '../../../../middleware/token'
import { tenantMiddleware } from '../../../../middleware/tenant'
import { checkRole } from '../../../../middleware/rbac'

const auth = [verifyTokenMiddleware, tenantMiddleware]
const security = [{ bearerAuth: [] }]

export default async function scheduleRoutes(app: FastifyInstance): Promise<void> {
  app.get<{ Params: { id: string } }>(
    '/api/v1/workflows/:id/schedules',
    { preHandler: auth, schema: { tags: ['Schedules'], security } },
    listHandler,
  )

  app.post<{ Params: { id: string } }>(
    '/api/v1/workflows/:id/schedules',
    { preHandler: [...auth, checkRole('admin', 'editor')], schema: { tags: ['Schedules'], security } },
    createHandler,
  )

  app.put<{ Params: { id: string } }>(
    '/api/v1/schedules/:id',
    { preHandler: [...auth, checkRole('admin', 'editor')], schema: { tags: ['Schedules'], security } },
    updateHandler,
  )

  app.delete<{ Params: { id: string } }>(
    '/api/v1/schedules/:id',
    { preHandler: [...auth, checkRole('admin')], schema: { tags: ['Schedules'], security } },
    deleteHandler,
  )
}
