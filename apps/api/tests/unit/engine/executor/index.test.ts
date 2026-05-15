import { describe, it, expect, vi } from 'vitest'
import { executeWorkflow } from '../../../../src/engine/executor/index'
import { WorkflowEmitter } from '../../../../src/engine/events/emitter'
import type { DagDefinition } from '../../../../src/interface/workflow.interface'

const delayDag = (ms = 10): DagDefinition => ({
  steps: [
    { id: 'a', type: 'delay', name: 'A', config: { ms } },
    { id: 'b', type: 'delay', name: 'B', config: { ms } },
  ],
  edges: [{ from: 'a', to: 'b' }],
})

const parallelDag = (): DagDefinition => ({
  steps: [
    { id: 'root', type: 'delay', name: 'Root', config: { ms: 5 } },
    { id: 'left', type: 'delay', name: 'Left', config: { ms: 5 } },
    { id: 'right', type: 'delay', name: 'Right', config: { ms: 5 } },
    { id: 'end', type: 'delay', name: 'End', config: { ms: 5 } },
  ],
  edges: [
    { from: 'root', to: 'left' },
    { from: 'root', to: 'right' },
    { from: 'left', to: 'end' },
    { from: 'right', to: 'end' },
  ],
})

describe('executeWorkflow', () => {
  it('executes a linear workflow successfully', async () => {
    const result = await executeWorkflow({ dag: delayDag() })
    expect(result.status).toBe('success')
    expect(Object.keys(result.results)).toHaveLength(2)
    expect(result.results['a'].status).toBe('success')
    expect(result.results['b'].status).toBe('success')
  })

  it('executes a parallel (diamond) workflow successfully', async () => {
    const result = await executeWorkflow({ dag: parallelDag() })
    expect(result.status).toBe('success')
    expect(Object.keys(result.results)).toHaveLength(4)
  })

  it('emits run:start and run:success events', async () => {
    const emitter = new WorkflowEmitter()
    const onStart = vi.fn()
    const onSuccess = vi.fn()
    emitter.on('run:start', onStart)
    emitter.on('run:success', onSuccess)

    await executeWorkflow({ dag: delayDag(), emitter })

    expect(onStart).toHaveBeenCalledOnce()
    expect(onSuccess).toHaveBeenCalledOnce()
  })

  it('emits step:start and step:success for each step', async () => {
    const emitter = new WorkflowEmitter()
    const stepStarts: string[] = []
    const stepSuccesses: string[] = []

    emitter.on('step:start', (e) => stepStarts.push(e.stepId))
    emitter.on('step:success', (e) => stepSuccesses.push(e.stepId))

    await executeWorkflow({ dag: delayDag(), emitter })

    expect(stepSuccesses).toContain('a')
    expect(stepSuccesses).toContain('b')
  })

  it('returns failed status when a step fails', async () => {
    const dag: DagDefinition = {
      steps: [
        { id: 'bad', type: 'script', name: 'Fail', config: { code: 'throw new Error("boom")' } },
      ],
      edges: [],
    }
    const result = await executeWorkflow({ dag })
    expect(result.status).toBe('failed')
    expect(result.error).toMatch(/boom/)
  })

  it('returns timeout status when workflow exceeds timeout', async () => {
    const dag: DagDefinition = {
      steps: [{ id: 'slow', type: 'delay', name: 'Slow', config: { ms: 500 } }],
      edges: [],
      timeout: 50,
    }
    const result = await executeWorkflow({ dag })
    expect(result.status).toBe('timeout')
    expect(result.error).toMatch(/timed out/)
  })

  it('parses raw input when dag is not provided', async () => {
    const raw = {
      steps: [{ id: 's1', type: 'delay', name: 'Step', config: { ms: 5 } }],
      edges: [],
    }
    const result = await executeWorkflow({ raw })
    expect(result.status).toBe('success')
  })

  it('emits run:failed when a step fails', async () => {
    const emitter = new WorkflowEmitter()
    const onFailed = vi.fn()
    emitter.on('run:failed', onFailed)

    const dag: DagDefinition = {
      steps: [{ id: 'fail', type: 'script', name: 'Fail', config: { code: 'throw new Error("err")' } }],
      edges: [],
    }

    await executeWorkflow({ dag, emitter })
    expect(onFailed).toHaveBeenCalledOnce()
  })
})
