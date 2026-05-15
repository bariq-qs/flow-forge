import { EventEmitter } from 'node:events'
import type { WorkflowRunResult } from '../../interface/workflow.interface'

export interface RunStartEvent {
  runId: string
  workflowId: string
  startedAt: Date
}

export interface RunSuccessEvent {
  runId: string
  results: WorkflowRunResult
  finishedAt: Date
}

export interface RunFailedEvent {
  runId: string
  error: string
  finishedAt: Date
}

export interface RunTimeoutEvent {
  runId: string
  timeoutMs: number
}

export interface StepStartEvent {
  runId: string
  stepId: string
  attempt: number
}

export interface StepSuccessEvent {
  runId: string
  stepId: string
  output: unknown
  durationMs: number
}

export interface StepFailedEvent {
  runId: string
  stepId: string
  error: string
  attempt: number
}

export type WorkflowEventMap = {
  'run:start': [RunStartEvent]
  'run:success': [RunSuccessEvent]
  'run:failed': [RunFailedEvent]
  'run:timeout': [RunTimeoutEvent]
  'step:start': [StepStartEvent]
  'step:success': [StepSuccessEvent]
  'step:failed': [StepFailedEvent]
}

// off() is needed for WebSocket cleanup — Node's EventEmitter has it, re-type it here
export class WorkflowEmitter extends EventEmitter {
  off<K extends keyof WorkflowEventMap>(
    event: K,
    listener: (payload: WorkflowEventMap[K][0]) => void,
  ): this {
    return super.off(event as string, listener)
  }
  emit<K extends keyof WorkflowEventMap>(event: K, payload: WorkflowEventMap[K][0]): boolean {
    return super.emit(event as string, payload)
  }

  on<K extends keyof WorkflowEventMap>(
    event: K,
    listener: (payload: WorkflowEventMap[K][0]) => void,
  ): this {
    return super.on(event as string, listener)
  }

  once<K extends keyof WorkflowEventMap>(
    event: K,
    listener: (payload: WorkflowEventMap[K][0]) => void,
  ): this {
    return super.once(event as string, listener)
  }
}

export const globalEmitter = new WorkflowEmitter()
