import { z } from 'zod'
import type { DagDefinition } from '../../interface/workflow.interface'

export class ParseError extends Error {
  constructor(
    message: string,
    public readonly details: z.ZodIssue[],
  ) {
    super(message)
    this.name = 'ParseError'
  }
}

const httpConfigSchema = z.object({
  url: z.string().url('url must be a valid URL'),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  headers: z.record(z.string()).optional(),
  body: z.unknown().optional(),
  timeoutMs: z.number().int().positive().optional(),
})

const scriptConfigSchema = z.object({
  code: z.string().min(1, 'code must not be empty'),
  timeoutMs: z.number().int().positive().optional(),
})

const delayConfigSchema = z.object({
  ms: z.number().int().positive('ms must be a positive integer'),
})

const conditionConfigSchema = z.object({
  expression: z.string().min(1, 'expression must not be empty'),
  branches: z.record(z.string()),
})

const retryConfigSchema = z.object({
  maxRetries: z.number().int().min(0).default(0),
  initialDelay: z.number().int().positive().default(1000),
  backoffMultiplier: z.number().positive().default(2),
  maxDelay: z.number().int().positive().default(30000),
})

const dagStepSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().min(1),
    type: z.literal('http'),
    name: z.string().min(1),
    config: httpConfigSchema,
    retryConfig: retryConfigSchema.optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('script'),
    name: z.string().min(1),
    config: scriptConfigSchema,
    retryConfig: retryConfigSchema.optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('delay'),
    name: z.string().min(1),
    config: delayConfigSchema,
    retryConfig: retryConfigSchema.optional(),
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('condition'),
    name: z.string().min(1),
    config: conditionConfigSchema,
    retryConfig: retryConfigSchema.optional(),
  }),
])

const dagEdgeSchema = z.object({
  from: z.string().min(1),
  to: z.string().min(1),
  condition: z.string().optional(),
})

const dagDefinitionSchema = z.object({
  steps: z.array(dagStepSchema).min(1, 'workflow must have at least one step'),
  edges: z.array(dagEdgeSchema),
  timeout: z.number().int().positive().optional(),
})

export function parseDAG(raw: unknown): DagDefinition {
  const result = dagDefinitionSchema.safeParse(raw)

  if (!result.success) {
    throw new ParseError('Invalid workflow definition', result.error.issues)
  }

  return result.data as DagDefinition
}
