import Fastify from 'fastify'
import { registerPlugins } from './pkg/plugins'
import { loadRoutes } from './transport/http/index'
import { registerWsRoutes } from './transport/ws/index'
import { errorHandler, notFoundHandler } from './pkg/response'
import { config } from './config/index'

export async function buildApp() {
  const app = Fastify({
    logger: config.isTest ? false : { level: config.logLevel },
    disableRequestLogging: config.isTest,
  })

  // Must be registered before any plugin/route registration — Fastify resolves
  // a route's error/not-found handler from the encapsulation context that was
  // active when the route was defined, so setting these afterward silently
  // falls back to Fastify's default {statusCode, error, message} shape.
  app.setNotFoundHandler(notFoundHandler)
  app.setErrorHandler(errorHandler)

  await registerPlugins(app)
  await loadRoutes(app)
  await registerWsRoutes(app)

  await app.ready()
  return app
}
