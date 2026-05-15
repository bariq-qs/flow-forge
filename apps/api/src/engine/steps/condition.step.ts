import vm from 'node:vm'
import type { ConditionConfig } from '../../interface/workflow.interface'

export interface ConditionStepResult {
  matchedBranch: string
  nextStepId: string
}

export async function executeConditionStep(
  config: ConditionConfig,
  stepOutputs: Record<string, unknown>,
): Promise<ConditionStepResult> {
  const { expression, branches } = config

  const sandbox = { outputs: stepOutputs, result: undefined as unknown }
  const context = vm.createContext(sandbox)

  try {
    const script = new vm.Script(`result = (${expression})`)
    script.runInContext(context, { timeout: 1000 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new Error(`Condition expression failed: ${message}`)
  }

  const matched = String(sandbox.result)

  if (!(matched in branches)) {
    const available = Object.keys(branches).join(', ')
    throw new Error(
      `Condition expression evaluated to "${matched}" but no matching branch. Available: ${available}`,
    )
  }

  return {
    matchedBranch: matched,
    nextStepId: branches[matched],
  }
}
