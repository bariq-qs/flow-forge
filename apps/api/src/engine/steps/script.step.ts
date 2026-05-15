import vm from 'node:vm'
import type { ScriptConfig } from '../../interface/workflow.interface'

export interface ScriptStepResult {
  output: unknown
}

export async function executeScriptStep(
  config: ScriptConfig,
  stepOutputs: Record<string, unknown>,
): Promise<ScriptStepResult> {
  const { code, timeoutMs = 5000 } = config

  const sandbox = {
    outputs: stepOutputs,
    result: undefined as unknown,
    console: {
      log: (...args: unknown[]) => console.log('[script]', ...args),
      error: (...args: unknown[]) => console.error('[script]', ...args),
    },
  }

  const context = vm.createContext(sandbox)

  // Wrap user code so the last expression is captured in `result`
  const wrappedCode = `(async () => { ${code} })()`

  const script = new vm.Script(wrappedCode)

  try {
    const promise = script.runInContext(context, { timeout: timeoutMs }) as Promise<unknown>
    sandbox.result = await promise
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new Error(`Script step failed: ${message}`)
  }

  return { output: sandbox.result }
}
