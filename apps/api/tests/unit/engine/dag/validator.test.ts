import { describe, it, expect } from 'vitest'
import { validateDAG, ValidationError, CycleError } from '../../../../src/engine/dag/validator'
import type { DagDefinition } from '../../../../src/interface/workflow.interface'

const makeStep = (id: string) => ({
  id,
  type: 'delay' as const,
  name: id,
  config: { ms: 10 },
})

describe('validateDAG', () => {
  it('passes a valid linear DAG', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a'), makeStep('b'), makeStep('c')],
      edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }],
    }
    expect(() => validateDAG(dag)).not.toThrow()
  })

  it('passes a diamond-shaped DAG', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a'), makeStep('b'), makeStep('c'), makeStep('d')],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'a', to: 'c' },
        { from: 'b', to: 'd' },
        { from: 'c', to: 'd' },
      ],
    }
    expect(() => validateDAG(dag)).not.toThrow()
  })

  it('throws ValidationError on duplicate step ids', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a'), makeStep('a')],
      edges: [],
    }
    expect(() => validateDAG(dag)).toThrow(ValidationError)
    expect(() => validateDAG(dag)).toThrow(/Duplicate step id/)
  })

  it('throws ValidationError when edge "from" references unknown step', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a')],
      edges: [{ from: 'unknown', to: 'a' }],
    }
    expect(() => validateDAG(dag)).toThrow(ValidationError)
    expect(() => validateDAG(dag)).toThrow(/unknown step id/)
  })

  it('throws ValidationError when edge "to" references unknown step', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a')],
      edges: [{ from: 'a', to: 'ghost' }],
    }
    expect(() => validateDAG(dag)).toThrow(ValidationError)
  })

  it('throws ValidationError on self-loop', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a')],
      edges: [{ from: 'a', to: 'a' }],
    }
    expect(() => validateDAG(dag)).toThrow(ValidationError)
    expect(() => validateDAG(dag)).toThrow(/Self-loop/)
  })

  it('throws CycleError on a simple 2-node cycle', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a'), makeStep('b')],
      edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'a' }],
    }
    expect(() => validateDAG(dag)).toThrow(CycleError)
  })

  it('throws CycleError on a 3-node cycle', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a'), makeStep('b'), makeStep('c')],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'c', to: 'a' },
      ],
    }
    expect(() => validateDAG(dag)).toThrow(CycleError)
  })

  it('CycleError includes the cycle path', () => {
    const dag: DagDefinition = {
      steps: [makeStep('x'), makeStep('y')],
      edges: [{ from: 'x', to: 'y' }, { from: 'y', to: 'x' }],
    }
    try {
      validateDAG(dag)
      expect.fail('should have thrown')
    } catch (err) {
      expect(err).toBeInstanceOf(CycleError)
      const cyclePath = (err as CycleError).cyclePath
      expect(cyclePath).toContain('x')
      expect(cyclePath).toContain('y')
    }
  })

  it('passes a single-node dag with no edges', () => {
    const dag: DagDefinition = { steps: [makeStep('solo')], edges: [] }
    expect(() => validateDAG(dag)).not.toThrow()
  })
})
