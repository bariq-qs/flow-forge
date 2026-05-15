import type { DelayConfig } from '../../interface/workflow.interface'

export interface DelayStepResult {
  delayedMs: number
}

export async function executeDelayStep(config: DelayConfig): Promise<DelayStepResult> {
  const { ms } = config

  await new Promise<void>((resolve) => setTimeout(resolve, ms))

  return { delayedMs: ms }
}
