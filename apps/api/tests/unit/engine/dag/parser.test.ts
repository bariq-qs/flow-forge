import { describe, it, expect } from 'vitest'
import { parseDAG, ParseError } from '../../../../src/engine/dag/parser'

const validDag = {
  steps: [
    { id: 'step-1', type: 'delay', name: 'Wait', config: { ms: 100 } },
    { id: 'step-2', type: 'delay', name: 'Wait 2', config: { ms: 200 } },
  ],
  edges: [{ from: 'step-1', to: 'step-2' }],
}

describe('parseDAG', () => {
  it('parses a valid DAG definition', () => {
    const dag = parseDAG(validDag)
    expect(dag.steps).toHaveLength(2)
    expect(dag.edges).toHaveLength(1)
    expect(dag.steps[0].id).toBe('step-1')
  })

  it('parses an http step with all fields', () => {
    const dag = parseDAG({
      steps: [
        {
          id: 'http-1',
          type: 'http',
          name: 'Call API',
          config: { url: 'https://example.com/api', method: 'POST', body: { key: 'val' } },
          retryConfig: { maxRetries: 3, initialDelay: 500, backoffMultiplier: 2, maxDelay: 10000 },
        },
      ],
      edges: [],
    })
    expect(dag.steps[0].type).toBe('http')
    expect(dag.steps[0].retryConfig?.maxRetries).toBe(3)
  })

  it('throws ParseError when steps array is empty', () => {
    expect(() => parseDAG({ steps: [], edges: [] })).toThrow(ParseError)
  })

  it('throws ParseError when http step is missing url', () => {
    const bad = {
      steps: [{ id: 's1', type: 'http', name: 'x', config: { method: 'GET' } }],
      edges: [],
    }
    expect(() => parseDAG(bad)).toThrow(ParseError)
  })

  it('throws ParseError when step id is empty string', () => {
    const bad = {
      steps: [{ id: '', type: 'delay', name: 'x', config: { ms: 100 } }],
      edges: [],
    }
    expect(() => parseDAG(bad)).toThrow(ParseError)
  })

  it('throws ParseError for unknown step type', () => {
    const bad = {
      steps: [{ id: 's1', type: 'unknown', name: 'x', config: {} }],
      edges: [],
    }
    expect(() => parseDAG(bad)).toThrow(ParseError)
  })

  it('throws ParseError when input is not an object', () => {
    expect(() => parseDAG('not a dag')).toThrow(ParseError)
    expect(() => parseDAG(null)).toThrow(ParseError)
    expect(() => parseDAG(42)).toThrow(ParseError)
  })

  it('accepts a dag with no edges (single step)', () => {
    const dag = parseDAG({
      steps: [{ id: 'only', type: 'delay', name: 'Solo', config: { ms: 50 } }],
      edges: [],
    })
    expect(dag.steps).toHaveLength(1)
    expect(dag.edges).toHaveLength(0)
  })

  it('parses optional timeout field', () => {
    const dag = parseDAG({ ...validDag, timeout: 60000 })
    expect(dag.timeout).toBe(60000)
  })
})
