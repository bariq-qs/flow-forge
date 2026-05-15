import { db } from '../../../../config/database'
import { HTTP_STATUS } from '../../../../pkg/constant'
import { triggerRun } from '../../internal/workflow-runs/workflow-runs.repository'
import type { RunDto } from '../../internal/workflow-runs/workflow-runs.interface'

interface WebhookRow {
  id: string
  workflow_id: string
  tenant_id: string
  token: string
  enabled: boolean
}

export async function triggerByToken(token: string): Promise<RunDto> {
  const webhook = await db('webhook_triggers').where({ token }).first<WebhookRow>()

  if (!webhook) {
    const err = new Error('Invalid webhook token') as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.UNAUTHORIZED
    throw err
  }

  if (!webhook.enabled) {
    const err = new Error('This webhook is disabled') as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.BAD_REQUEST
    throw err
  }

  return triggerRun(webhook.tenant_id, webhook.workflow_id, 'webhook')
}
