import type { FastifyInstance } from 'fastify'
import healthRoutes from '../../modules/health/health.route'
import authRoutes from '../../modules/v1/internal/auth/auth.route'
import workflowRoutes from '../../modules/v1/internal/workflows/workflows.route'
import workflowRunRoutes from '../../modules/v1/internal/workflow-runs/workflow-runs.route'
import scheduleRoutes from '../../modules/v1/internal/schedules/schedules.route'
import webhookRoutes from '../../modules/v1/public/webhooks/webhooks.route'
import statsRoutes from '../../modules/v1/internal/stats/stats.route'

export async function loadRoutes(app: FastifyInstance): Promise<void> {
  await app.register(healthRoutes)
  await app.register(authRoutes)
  await app.register(workflowRoutes)
  await app.register(workflowRunRoutes)
  await app.register(scheduleRoutes)
  await app.register(webhookRoutes)
  await app.register(statsRoutes)
}
