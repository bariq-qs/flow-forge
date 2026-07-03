import { v4 as uuidv4 } from 'uuid'
import { db } from '../../../../config/database'
import { paginate, parsePagination } from '../../../../pkg/knex'
import { HTTP_STATUS } from '../../../../pkg/constant'
import { executeWorkflow } from '../../../../engine/executor/index'
import { globalEmitter } from '../../../../engine/events/emitter'
import { getCurrentDefinition } from '../workflows/workflows.repository'
import { analyzeFailure } from '../../../../pkg/llm'
import type { RunDto, StepRunDto, FailureAnalysisDto, RunRow, StepRunRow } from './workflow-runs.interface'
import type { WorkflowRunResult, DagDefinition } from '../../../../interface/workflow.interface'
import type { TriggerType } from '../../../../pkg/constant'

function toRunDto(row: RunRow): RunDto {
  return {
    id: row.id,
    workflowId: row.workflow_id,
    versionId: row.version_id,
    status: row.status,
    trigger: row.trigger,
    error: row.error,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    createdAt: row.created_at,
  }
}

function toStepDto(row: StepRunRow): StepRunDto {
  return {
    id: row.id,
    stepId: row.step_id,
    stepName: row.step_name,
    status: row.status,
    output: row.output ? JSON.parse(row.output) : null,
    error: row.error,
    attempts: row.attempts,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
  }
}

export async function triggerRun(
  tenantId: string,
  workflowId: string,
  trigger: TriggerType = 'manual',
): Promise<RunDto> {
  const versionRow = await getCurrentDefinition(tenantId, workflowId)
  const runId = uuidv4()

  await db('workflow_runs').insert({
    id: runId,
    workflow_id: workflowId,
    tenant_id: tenantId,
    version_id: versionRow.id,
    status: 'running',
    trigger,
    started_at: new Date().toISOString(),
  })

  const definition = JSON.parse(versionRow.definition)

  const execResult = await executeWorkflow({
    raw: definition,
    workflowId,
    tenantId,
    emitter: globalEmitter,
  })

  await persistResults(runId, tenantId, execResult.results)

  await db('workflow_runs').where('id', runId).update({
    status: execResult.status,
    error: execResult.error ?? null,
    finished_at: execResult.finishedAt.toISOString(),
  })

  const row = await db('workflow_runs').where('id', runId).first<RunRow>()
  return toRunDto(row!)
}

async function persistResults(
  runId: string,
  tenantId: string,
  results: WorkflowRunResult,
): Promise<void> {
  const stepValues = Object.values(results)
  if (stepValues.length === 0) return

  const stepRows = stepValues.map((r) => ({
    id: uuidv4(),
    run_id: runId,
    tenant_id: tenantId,
    step_id: r.stepId,
    step_name: r.stepId,
    status: r.status,
    output: r.output !== undefined ? JSON.stringify(r.output) : null,
    error: r.error ?? null,
    attempts: r.attempts,
    started_at: r.startedAt.toISOString(),
    finished_at: r.finishedAt.toISOString(),
  }))

  // execution_logs: one row per step that produced output or an error.
  // This is the separate high-volume log store — append-only, never updated.
  const logRows = stepValues
    .filter((r) => r.output !== undefined || r.error)
    .map((r) => ({
      id: uuidv4(),
      run_id: runId,
      step_id: r.stepId,
      level: r.status === 'failed' ? 'error' : 'info',
      message: r.error ?? JSON.stringify(r.output),
      logged_at: r.finishedAt.toISOString(),
    }))

  await db.transaction(async (trx) => {
    await trx('step_runs').insert(stepRows)
    if (logRows.length > 0) await trx('execution_logs').insert(logRows)
  })
}

export async function listRuns(
  tenantId: string,
  workflowId: string,
  query: { page?: unknown; limit?: unknown },
) {
  const { page, limit } = parsePagination(query)
  const q = db('workflow_runs')
    .where({ tenant_id: tenantId, workflow_id: workflowId })
    .orderBy('created_at', 'desc')

  const result = await paginate<RunRow>(q, { page, limit })
  return { ...result, data: result.data.map(toRunDto) }
}

export async function getRun(tenantId: string, runId: string): Promise<RunDto & { steps: StepRunDto[] }> {
  const run = await db('workflow_runs').where({ id: runId, tenant_id: tenantId }).first<RunRow>()
  if (!run) {
    const err = new Error(`Run "${runId}" not found`) as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.NOT_FOUND
    throw err
  }

  const steps = await db('step_runs').where('run_id', runId).select<StepRunRow[]>()

  return { ...toRunDto(run), steps: steps.map(toStepDto) }
}

export async function analyzeRunFailure(tenantId: string, runId: string): Promise<FailureAnalysisDto> {
  const run = await db('workflow_runs').where({ id: runId, tenant_id: tenantId }).first<RunRow>()
  if (!run) {
    const err = new Error(`Run "${runId}" not found`) as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.NOT_FOUND
    throw err
  }

  if (run.status !== 'failed' && run.status !== 'timeout') {
    const err = new Error(
      `Cannot analyze a run with status "${run.status}" — only failed or timed-out runs can be diagnosed`,
    ) as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.BAD_REQUEST
    throw err
  }

  const failedStep = await db('step_runs')
    .where({ run_id: runId, tenant_id: tenantId, status: 'failed' })
    .orderBy('finished_at', 'desc')
    .first<StepRunRow>()

  if (!failedStep) {
    const err = new Error('No failed step found for this run') as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.NOT_FOUND
    throw err
  }

  const [workflow, version] = await Promise.all([
    db('workflows').where({ id: run.workflow_id, tenant_id: tenantId }).first<{ name: string }>(),
    db('workflow_versions').where({ id: run.version_id, tenant_id: tenantId }).first<{ definition: string }>(),
  ])

  const definition = version ? (JSON.parse(version.definition) as DagDefinition) : undefined
  const stepDef = definition?.steps.find((s) => s.id === failedStep.step_id)
  // step_runs.step_name currently mirrors step_id (see persistResults above);
  // the human-readable name only lives in the versioned DAG definition.
  const stepName = stepDef?.name ?? failedStep.step_name

  const analysis = await analyzeFailure({
    workflowName: workflow?.name ?? 'unknown workflow',
    stepName,
    stepType: stepDef?.type ?? 'unknown',
    attempts: failedStep.attempts,
    error: failedStep.error ?? run.error ?? 'Unknown error',
    stepConfig: stepDef?.config,
  })

  return { runId, stepId: failedStep.step_id, stepName, ...analysis }
}

export async function cancelRun(tenantId: string, runId: string): Promise<RunDto> {
  const run = await db('workflow_runs').where({ id: runId, tenant_id: tenantId }).first<RunRow>()
  if (!run) {
    const err = new Error(`Run "${runId}" not found`) as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.NOT_FOUND
    throw err
  }

  if (!['pending', 'running'].includes(run.status)) {
    const err = new Error(`Cannot cancel a run with status "${run.status}"`) as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.BAD_REQUEST
    throw err
  }

  await db('workflow_runs').where('id', runId).update({
    status: 'cancelled',
    finished_at: new Date().toISOString(),
  })

  const updated = await db('workflow_runs').where('id', runId).first<RunRow>()
  return toRunDto(updated!)
}
