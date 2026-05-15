import type { FastifyInstance } from 'fastify'
import { webhookTriggerHandler } from './webhooks.handler'

export default async function webhookRoutes(app: FastifyInstance): Promise<void> {
  app.post<{ Params: { token: string } }>(
    '/api/v1/webhooks/:token',
    { schema: { tags: ['Webhooks'] } },
    webhookTriggerHandler,
  )
}
