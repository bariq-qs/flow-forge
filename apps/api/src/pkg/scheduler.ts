import cron from 'node-cron'
import { logger } from './logger'

const jobs = new Map<string, cron.ScheduledTask>()

export function registerJob(
  scheduleId: string,
  expression: string,
  fn: () => Promise<void>,
): void {
  if (jobs.has(scheduleId)) {
    unregisterJob(scheduleId)
  }

  const task = cron.schedule(expression, async () => {
    try {
      await fn()
    } catch (err) {
      logger.error(`Cron job ${scheduleId} failed`, err)
    }
  })

  jobs.set(scheduleId, task)
  logger.info(`Registered cron job ${scheduleId} with expression "${expression}"`)
}

export function unregisterJob(scheduleId: string): void {
  const task = jobs.get(scheduleId)
  if (task) {
    task.stop()
    jobs.delete(scheduleId)
    logger.info(`Unregistered cron job ${scheduleId}`)
  }
}

export function getActiveJobCount(): number {
  return jobs.size
}
