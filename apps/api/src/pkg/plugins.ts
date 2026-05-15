import type { FastifyInstance } from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import websocket from '@fastify/websocket'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { config } from '../config/index'

export async function registerPlugins(app: FastifyInstance): Promise<void> {
  await app.register(websocket)

  await app.register(cors, {
    origin: config.cors.origin,
    credentials: true,
  })

  await app.register(rateLimit, {
    global: true,
    max: 100,
    timeWindow: '1 minute',
    errorResponseBuilder: () => ({
      status: 'error',
      message: 'Too many requests. Please slow down.',
    }),
  })

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'FlowForge API',
        description: 'Real-Time Multi-Tenant Workflow Orchestration Engine',
        version: '1.0.0',
      },
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
  })

  await app.register(swaggerUi, {
    routePrefix: '/docs',
  })
}
