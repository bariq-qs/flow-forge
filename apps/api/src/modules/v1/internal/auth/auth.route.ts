import type { FastifyInstance } from 'fastify'
import { signInHandler, meHandler, signOutHandler } from './auth.handler'
import { verifyTokenMiddleware } from '../../../../middleware/token'
import { authRateLimit } from '../../../../middleware/rate-limit'

export default async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/api/v1/auth/signin',
    {
      config: { rateLimit: authRateLimit },
      schema: { tags: ['Auth'] },
    },
    signInHandler,
  )

  app.get(
    '/api/v1/auth/me',
    {
      preHandler: [verifyTokenMiddleware],
      schema: { tags: ['Auth'], security: [{ bearerAuth: [] }] },
    },
    meHandler,
  )

  app.post(
    '/api/v1/auth/signout',
    {
      preHandler: [verifyTokenMiddleware],
      schema: { tags: ['Auth'], security: [{ bearerAuth: [] }] },
    },
    signOutHandler,
  )
}
