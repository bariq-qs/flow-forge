import type { FastifyInstance } from 'fastify'
import {
  listHandler,
  getHandler,
  createHandler,
  updateHandler,
  deleteHandler,
  listVersionsHandler,
  rollbackHandler,
} from './workflows.handler'
import { verifyTokenMiddleware } from '../../../../middleware/token'
import { tenantMiddleware } from '../../../../middleware/tenant'
import { checkRole } from '../../../../middleware/rbac'

const auth = [verifyTokenMiddleware, tenantMiddleware]
const security = [{ bearerAuth: [] }]

export default async function workflowRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/workflows', { preHandler: auth, schema: { tags: ['Workflows'], security } }, listHandler)

  app.post('/api/v1/workflows', { preHandler: [...auth, checkRole('admin', 'editor')], schema: { tags: ['Workflows'], security } }, createHandler)

  app.get<{ Params: { id: string } }>('/api/v1/workflows/:id', { preHandler: auth, schema: { tags: ['Workflows'], security } }, getHandler)

  app.put<{ Params: { id: string } }>('/api/v1/workflows/:id', { preHandler: [...auth, checkRole('admin', 'editor')], schema: { tags: ['Workflows'], security } }, updateHandler)

  app.delete<{ Params: { id: string } }>('/api/v1/workflows/:id', { preHandler: [...auth, checkRole('admin')], schema: { tags: ['Workflows'], security } }, deleteHandler)

  app.get<{ Params: { id: string } }>('/api/v1/workflows/:id/versions', { preHandler: auth, schema: { tags: ['Workflows'], security } }, listVersionsHandler)

  app.post<{ Params: { id: string } }>('/api/v1/workflows/:id/rollback', { preHandler: [...auth, checkRole('admin', 'editor')], schema: { tags: ['Workflows'], security } }, rollbackHandler)
}
