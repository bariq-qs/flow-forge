import { create } from 'zustand'
import type { RunStatus, StepStatus } from '../types/run.types'

export interface LiveStepState {
  stepId: string
  status: StepStatus
  attempt?: number
  output?: unknown
  error?: string
  durationMs?: number
}

interface RunStoreState {
  runId: string | null
  runStatus: RunStatus | null
  steps: Record<string, LiveStepState>
  startRun: (runId: string) => void
  setRunStatus: (status: RunStatus) => void
  upsertStep: (step: LiveStepState) => void
  reset: () => void
}

export const useRunStore = create<RunStoreState>((set) => ({
  runId: null,
  runStatus: null,
  steps: {},
  startRun: (runId) => set({ runId, runStatus: 'running', steps: {} }),
  setRunStatus: (runStatus) => set({ runStatus }),
  upsertStep: (step) =>
    set((s) => ({ steps: { ...s.steps, [step.stepId]: step } })),
  reset: () => set({ runId: null, runStatus: null, steps: {} }),
}))
