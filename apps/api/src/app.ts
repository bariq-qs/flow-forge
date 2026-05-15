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

  await registerPlugins(app)
  await loadRoutes(app)
  await registerWsRoutes(app)

  app.setNotFoundHandler(notFoundHandler)
  app.setErrorHandler(errorHandler)

  await app.ready()
  return app
}
