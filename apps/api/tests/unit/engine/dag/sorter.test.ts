import { describe, it, expect } from 'vitest'
import { sortDAG } from '../../../../src/engine/dag/sorter'
import type { DagDefinition } from '../../../../src/interface/workflow.interface'

const makeStep = (id: string) => ({
  id,
  type: 'delay' as const,
  name: id,
  config: { ms: 10 },
})

describe('sortDAG', () => {
  it('single node returns one layer with one step', () => {
    const dag: DagDefinition = { steps: [makeStep('a')], edges: [] }
    expect(sortDAG(dag)).toEqual([['a']])
  })

  it('linear chain returns sequential single-step layers', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a'), makeStep('b'), makeStep('c')],
      edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }],
    }
    expect(sortDAG(dag)).toEqual([['a'], ['b'], ['c']])
  })

  it('diamond shape: b and c run in parallel after a, then d', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a'), makeStep('b'), makeStep('c'), makeStep('d')],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'a', to: 'c' },
        { from: 'b', to: 'd' },
        { from: 'c', to: 'd' },
      ],
    }
    const layers = sortDAG(dag)
    expect(layers[0]).toEqual(['a'])
    expect(layers[1].sort()).toEqual(['b', 'c'])
    expect(layers[2]).toEqual(['d'])
  })

  it('two independent roots run in the same first layer', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a'), makeStep('b'), makeStep('c')],
      edges: [{ from: 'a', to: 'c' }, { from: 'b', to: 'c' }],
    }
    const layers = sortDAG(dag)
    expect(layers[0].sort()).toEqual(['a', 'b'])
    expect(layers[1]).toEqual(['c'])
  })

  it('fully parallel dag (no edges) returns one layer with all steps', () => {
    const dag: DagDefinition = {
      steps: [makeStep('x'), makeStep('y'), makeStep('z')],
      edges: [],
    }
    const layers = sortDAG(dag)
    expect(layers).toHaveLength(1)
    expect(layers[0].sort()).toEqual(['x', 'y', 'z'])
  })

  it('total steps count matches input', () => {
    const dag: DagDefinition = {
      steps: [makeStep('a'), makeStep('b'), makeStep('c'), makeStep('d')],
      edges: [{ from: 'a', to: 'b' }, { from: 'a', to: 'c' }, { from: 'b', to: 'd' }, { from: 'c', to: 'd' }],
    }
    const layers = sortDAG(dag)
    const total = layers.flat().length
    expect(total).toBe(4)
  })
})
