import type { JwtPayload } from '../pkg/jwt'

declare module 'fastify' {
  interface FastifyRequest {
    user: JwtPayload
    tenantId: string
  }
}
