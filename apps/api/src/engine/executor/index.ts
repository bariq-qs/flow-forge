import { v4 as uuidv4 } from 'uuid'
import { parseDAG } from '../dag/parser'
import { validateDAG } from '../dag/validator'
import { sortDAG } from '../dag/sorter'
import { runStep } from './runner'
import { WorkflowEmitter } from '../events/emitter'
import type {
  DagDefinition,
  WorkflowRunResult,
  ExecutionContext,
} from '../../interface/workflow.interface'

export interface ExecuteWorkflowOptions {
  raw?: unknown
  dag?: DagDefinition
  workflowId?: string
  tenantId?: string
  emitter?: WorkflowEmitter
}

export interface ExecuteWorkflowResult {
  runId: string
  status: 'success' | 'failed' | 'timeout'
  results: WorkflowRunResult
  startedAt: Date
  finishedAt: Date
  error?: string
}

const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000  // 5 minutes

export async function executeWorkflow(options: ExecuteWorkflowOptions): Promise<ExecuteWorkflowResult> {
  const { workflowId = 'unknown', tenantId = 'default', emitter = new WorkflowEmitter() } = options

  const dag = options.dag ?? parseDAG(options.raw)
  validateDAG(dag)
  const layers = sortDAG(dag)

  const stepMap = new Map(dag.steps.map((s) => [s.id, s]))

  const runId = uuidv4()
  const startedAt = new Date()

  const ctx: ExecutionContext = {
    runId,
    workflowId,
    tenantId,
    stepOutputs: {},
  }

  emitter.emit('run:start', { runId, workflowId, startedAt })

  const timeoutMs = dag.timeout ?? DEFAULT_TIMEOUT_MS

  async function runAllLayers(): Promise<WorkflowRunResult> {
    const results: WorkflowRunResult = {}

    for (const layer of layers) {
      const layerResults = await Promise.all(
        layer.map((stepId) => {
          const step = stepMap.get(stepId)!
          return runStep(step, ctx, emitter)
        }),
      )

      for (const result of layerResults) {
        results[result.stepId] = result

        // Stop execution if a step failed and has no retry budget left
        if (result.status === 'failed') {
          throw new StepFailureError(result.stepId, result.error ?? 'unknown error', results)
        }
      }
    }

    return results
  }

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new TimeoutError(timeoutMs)), timeoutMs),
  )

  try {
    const results = await Promise.race([runAllLayers(), timeoutPromise])
    const finishedAt = new Date()

    emitter.emit('run:success', { runId, results, finishedAt })

    return { runId, status: 'success', results, startedAt, finishedAt }
  } catch (err) {
    const finishedAt = new Date()

    if (err instanceof TimeoutError) {
      emitter.emit('run:timeout', { runId, timeoutMs })
      return {
        runId,
        status: 'timeout',
        results: {},
        startedAt,
        finishedAt,
        error: `Workflow timed out after ${timeoutMs}ms`,
      }
    }

    if (err instanceof StepFailureError) {
      const error = `Step "${err.stepId}" failed: ${err.stepError}`
      emitter.emit('run:failed', { runId, error, finishedAt })
      return {
        runId,
        status: 'failed',
        results: err.partialResults,
        startedAt,
        finishedAt,
        error,
      }
    }

    const error = err instanceof Error ? err.message : String(err)
    emitter.emit('run:failed', { runId, error, finishedAt })
    return { runId, status: 'failed', results: {}, startedAt, finishedAt, error }
  }
}

class TimeoutError extends Error {
  constructor(public readonly timeoutMs: number) {
    super(`Workflow timed out after ${timeoutMs}ms`)
    this.name = 'TimeoutError'
  }
}

class StepFailureError extends Error {
  constructor(
    public readonly stepId: string,
    public readonly stepError: string,
    public readonly partialResults: WorkflowRunResult,
  ) {
    super(`Step "${stepId}" failed: ${stepError}`)
    this.name = 'StepFailureError'
  }
}
