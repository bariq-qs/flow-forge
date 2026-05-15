import type { RetryConfig } from '../../interface/workflow.interface'

export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 0,
  initialDelay: 1000,
  backoffMultiplier: 2,
  maxDelay: 30000,
}

function jitter(ms: number): number {
  // ±10% random jitter to avoid thundering herd
  const factor = 0.9 + Math.random() * 0.2
  return Math.floor(ms * factor)
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  config: Partial<RetryConfig> = {},
): Promise<T> {
  const { maxRetries, initialDelay, backoffMultiplier, maxDelay } = {
    ...DEFAULT_RETRY_CONFIG,
    ...config,
  }

  let lastError: unknown
  let attempt = 0

  while (attempt <= maxRetries) {
    try {
      return await fn()
    } catch (err) {
      lastError = err
      attempt++

      if (attempt > maxRetries) break

      const backoffMs = Math.min(
        initialDelay * Math.pow(backoffMultiplier, attempt - 1),
        maxDelay,
      )
      await delay(jitter(backoffMs))
    }
  }

  throw lastError
}
