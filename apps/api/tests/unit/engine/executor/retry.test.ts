import { describe, it, expect, vi } from 'vitest'
import { withRetry } from '../../../../src/engine/executor/retry'

describe('withRetry', () => {
  it('returns result immediately if fn succeeds on first attempt', async () => {
    const fn = vi.fn().mockResolvedValue('ok')
    const result = await withRetry(fn, { maxRetries: 3, initialDelay: 10, backoffMultiplier: 2, maxDelay: 1000 })
    expect(result).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('retries on failure and succeeds on second attempt', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue('recovered')

    const result = await withRetry(fn, { maxRetries: 2, initialDelay: 1, backoffMultiplier: 1, maxDelay: 10 })
    expect(result).toBe('recovered')
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('throws last error after exhausting all retries', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('always fails'))

    await expect(
      withRetry(fn, { maxRetries: 2, initialDelay: 1, backoffMultiplier: 1, maxDelay: 10 }),
    ).rejects.toThrow('always fails')

    // 1 initial + 2 retries = 3 total calls
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('does not retry when maxRetries is 0', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('no retry'))

    await expect(
      withRetry(fn, { maxRetries: 0, initialDelay: 1, backoffMultiplier: 2, maxDelay: 100 }),
    ).rejects.toThrow('no retry')

    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('works with default config (no retry config passed)', async () => {
    const fn = vi.fn().mockResolvedValue(42)
    const result = await withRetry(fn)
    expect(result).toBe(42)
  })

  it('retries exact maxRetries times before throwing', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('x'))
    const maxRetries = 4

    await expect(
      withRetry(fn, { maxRetries, initialDelay: 1, backoffMultiplier: 1, maxDelay: 10 }),
    ).rejects.toThrow()

    expect(fn).toHaveBeenCalledTimes(maxRetries + 1)
  })
})
