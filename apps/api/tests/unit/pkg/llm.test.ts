import { describe, it, expect, vi, beforeEach } from 'vitest'

const createMock = vi.fn()

vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn().mockImplementation(() => ({
    messages: { create: createMock },
  })),
}))

// Config is parsed from process.env at import time, before this file's own
// code runs (ESM import hoisting) — mock it directly rather than racing env vars.
vi.mock('../../../src/config/index', () => ({
  config: {
    logLevel: 'error',
    isTest: true,
    ai: { anthropicApiKey: 'test-anthropic-key', model: 'claude-opus-4-8' },
  },
}))

import { analyzeFailure, LlmError } from '../../../src/pkg/llm'
import type { FailureContext } from '../../../src/pkg/llm'

function textResponse(text: string) {
  return { content: [{ type: 'text', text }] }
}

const baseContext: FailureContext = {
  workflowName: 'Order Sync',
  stepName: 'Call Inventory API',
  stepType: 'http',
  attempts: 3,
  error: 'connect ECONNREFUSED 127.0.0.1:4000',
  stepConfig: { url: 'http://localhost:4000/inventory', method: 'GET' },
}

describe('analyzeFailure', () => {
  beforeEach(() => {
    createMock.mockReset()
  })

  it('returns the parsed analysis on a well-formed JSON response', async () => {
    createMock.mockResolvedValueOnce(
      textResponse(
        JSON.stringify({
          diagnosis: 'The inventory service is unreachable from this host.',
          suggestedFix: 'Confirm the inventory service is running and reachable on port 4000.',
          confidence: 'high',
        }),
      ),
    )

    const result = await analyzeFailure(baseContext)

    expect(result).toEqual({
      diagnosis: 'The inventory service is unreachable from this host.',
      suggestedFix: 'Confirm the inventory service is running and reachable on port 4000.',
      confidence: 'high',
    })
    expect(createMock).toHaveBeenCalledTimes(1)
  })

  it('retries once when the first response fails schema validation, then succeeds', async () => {
    createMock
      .mockResolvedValueOnce(textResponse('```json\n{"diagnosis": "incomplete"}\n```'))
      .mockResolvedValueOnce(
        textResponse(
          JSON.stringify({ diagnosis: 'Timed out', suggestedFix: 'Increase timeoutMs on the step config', confidence: 'medium' }),
        ),
      )

    const result = await analyzeFailure(baseContext)

    expect(createMock).toHaveBeenCalledTimes(2)
    expect(result.confidence).toBe('medium')
  })

  it('throws LlmError when the model never returns valid JSON, without retrying more than once', async () => {
    createMock.mockResolvedValue(textResponse('I cannot help with that.'))

    await expect(analyzeFailure(baseContext)).rejects.toThrow(LlmError)
    expect(createMock).toHaveBeenCalledTimes(2)
  })

  it('truncates oversized error and config text before sending to the model', async () => {
    createMock.mockResolvedValueOnce(
      textResponse(JSON.stringify({ diagnosis: 'x', suggestedFix: 'y', confidence: 'low' })),
    )

    await analyzeFailure({ ...baseContext, error: 'x'.repeat(10_000) })

    const sentPrompt = createMock.mock.calls[0][0].messages[0].content as string
    expect(sentPrompt.length).toBeLessThan(6000)
    expect(sentPrompt).toContain('truncated')
  })
})
