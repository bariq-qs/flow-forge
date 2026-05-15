import type {
  DagStep,
  StepResult,
  ExecutionContext,
} from '../../interface/workflow.interface'
import { executeHttpStep } from '../steps/http.step'
import { executeScriptStep } from '../steps/script.step'
import { executeDelayStep } from '../steps/delay.step'
import { executeConditionStep } from '../steps/condition.step'
import { withRetry, DEFAULT_RETRY_CONFIG } from './retry'
import type { WorkflowEmitter } from '../events/emitter'

export async function runStep(
  step: DagStep,
  ctx: ExecutionContext,
  emitter: WorkflowEmitter,
): Promise<StepResult> {
  const startedAt = new Date()
  let attempt = 0

  const retryConfig = step.retryConfig ?? DEFAULT_RETRY_CONFIG

  emitter.emit('step:start', { runId: ctx.runId, stepId: step.id, attempt: 0 })

  try {
    let output: unknown

    await withRetry(async () => {
      attempt++
      emitter.emit('step:start', { runId: ctx.runId, stepId: step.id, attempt })
      output = await dispatchStep(step, ctx)
    }, retryConfig)

    const finishedAt = new Date()
    const durationMs = finishedAt.getTime() - startedAt.getTime()

    emitter.emit('step:success', {
      runId: ctx.runId,
      stepId: step.id,
      output,
      durationMs,
    })

    ctx.stepOutputs[step.id] = output

    return {
      stepId: step.id,
      status: 'success',
      output,
      startedAt,
      finishedAt,
      attempts: attempt,
    }
  } catch (err) {
    const finishedAt = new Date()
    const error = err instanceof Error ? err.message : String(err)

    emitter.emit('step:failed', {
      runId: ctx.runId,
      stepId: step.id,
      error,
      attempt,
    })

    return {
      stepId: step.id,
      status: 'failed',
      error,
      startedAt,
      finishedAt,
      attempts: attempt,
    }
  }
}

async function dispatchStep(step: DagStep, ctx: ExecutionContext): Promise<unknown> {
  switch (step.type) {
    case 'http':
      return executeHttpStep(step.config as Parameters<typeof executeHttpStep>[0])

    case 'script':
      return executeScriptStep(
        step.config as Parameters<typeof executeScriptStep>[0],
        ctx.stepOutputs,
      )

    case 'delay':
      return executeDelayStep(step.config as Parameters<typeof executeDelayStep>[0])

    case 'condition':
      return executeConditionStep(
        step.config as Parameters<typeof executeConditionStep>[0],
        ctx.stepOutputs,
      )
  }
}
