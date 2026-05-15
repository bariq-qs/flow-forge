import { v4 as uuidv4 } from 'uuid'
import cron from 'node-cron'
import { db } from '../../../../config/database'
import { registerJob, unregisterJob } from '../../../../pkg/scheduler'
import { triggerRun } from '../workflow-runs/workflow-runs.repository'
import { HTTP_STATUS } from '../../../../pkg/constant'
import type { ScheduleRow, ScheduleDto } from './schedules.interface'

function toDto(row: ScheduleRow): ScheduleDto {
  return {
    id: row.id,
    workflowId: row.workflow_id,
    cronExpression: row.cron_expression,
    enabled: Boolean(row.enabled),
    lastRunAt: row.last_run_at,
    createdAt: row.created_at,
  }
}

function notFound(id: string): Error & { statusCode: number } {
  const err = new Error(`Schedule "${id}" not found`) as Error & { statusCode: number }
  err.statusCode = HTTP_STATUS.NOT_FOUND
  return err
}

export async function listSchedules(tenantId: string, workflowId: string): Promise<ScheduleDto[]> {
  const rows = await db('schedules')
    .where({ tenant_id: tenantId, workflow_id: workflowId })
    .select<ScheduleRow[]>()
  return rows.map(toDto)
}

export async function createSchedule(
  tenantId: string,
  workflowId: string,
  cronExpression: string,
): Promise<ScheduleDto> {
  if (!cron.validate(cronExpression)) {
    const err = new Error(`Invalid cron expression: "${cronExpression}"`) as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.BAD_REQUEST
    throw err
  }

  const id = uuidv4()
  await db('schedules').insert({
    id,
    workflow_id: workflowId,
    tenant_id: tenantId,
    cron_expression: cronExpression,
    enabled: true,
  })

  registerJob(id, cronExpression, async () => {
    await triggerRun(tenantId, workflowId, 'schedule')
    await db('schedules').where('id', id).update({ last_run_at: new Date().toISOString() })
  })

  const row = await db('schedules').where('id', id).first<ScheduleRow>()
  return toDto(row!)
}

export async function updateSchedule(
  tenantId: string,
  id: string,
  updates: { cronExpression?: string; enabled?: boolean },
): Promise<ScheduleDto> {
  const row = await db('schedules').where({ id, tenant_id: tenantId }).first<ScheduleRow>()
  if (!row) throw notFound(id)

  const patch: Partial<ScheduleRow> = {}
  if (updates.cronExpression !== undefined) {
    if (!cron.validate(updates.cronExpression)) {
      const err = new Error(`Invalid cron expression`) as Error & { statusCode: number }
      err.statusCode = HTTP_STATUS.BAD_REQUEST
      throw err
    }
    patch.cron_expression = updates.cronExpression
  }
  if (updates.enabled !== undefined) patch.enabled = updates.enabled

  await db('schedules').where('id', id).update({ ...patch, updated_at: new Date().toISOString() })

  const updated = await db('schedules').where('id', id).first<ScheduleRow>()
  const dto = toDto(updated!)

  if (dto.enabled) {
    registerJob(id, dto.cronExpression, async () => {
      await triggerRun(tenantId, row.workflow_id, 'schedule')
      await db('schedules').where('id', id).update({ last_run_at: new Date().toISOString() })
    })
  } else {
    unregisterJob(id)
  }

  return dto
}

export async function deleteSchedule(tenantId: string, id: string): Promise<void> {
  const deleted = await db('schedules').where({ id, tenant_id: tenantId }).delete()
  if (!deleted) throw notFound(id)
  unregisterJob(id)
}
