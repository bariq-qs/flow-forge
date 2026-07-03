import Anthropic from '@anthropic-ai/sdk'
import { z } from 'zod'
import { config } from '../config/index'
import { logger } from './logger'
import { HTTP_STATUS } from './constant'

// Caps how much of a step's error/output/config text we forward to the model.
// Execution logs can be arbitrarily large (e.g. a stack trace or an HTML error
// page from a failed HTTP step); without this, one bad step could blow past
// the model's context window or balloon cost on a single diagnosis call.
const MAX_FIELD_CHARS = 4000

// The diagnosis itself is a couple of sentences plus a short fix — 512 tokens
// leaves headroom without paying for (or waiting on) a long-form response.
const MAX_OUTPUT_TOKENS = 512

const analysisSchema = z.object({
  diagnosis: z.string().min(1),
  suggestedFix: z.string().min(1),
  confidence: z.enum(['low', 'medium', 'high']),
})

export type FailureAnalysis = z.infer<typeof analysisSchema>

export interface FailureContext {
  workflowName: string
  stepName: string
  stepType: string
  attempts: number
  error: string
  stepConfig?: unknown
}

export class LlmError extends Error {
  statusCode: number = HTTP_STATUS.INTERNAL

  constructor(message: string, statusCode?: number) {
    super(message)
    this.name = 'LlmError'
    if (statusCode) this.statusCode = statusCode
  }
}

let client: Anthropic | null = null

function getClient(): Anthropic {
  if (!config.ai.anthropicApiKey) {
    throw new LlmError('AI failure analysis is not configured (missing ANTHROPIC_API_KEY)', HTTP_STATUS.UNPROCESSABLE)
  }
  client ??= new Anthropic({ apiKey: config.ai.anthropicApiKey })
  return client
}

function truncate(text: string, max = MAX_FIELD_CHARS): string {
  return text.length > max ? `${text.slice(0, max)}\n…[truncated ${text.length - max} chars]` : text
}

function buildPrompt(ctx: FailureContext): string {
  return [
    'A step in a workflow orchestration engine (FlowForge) failed. Diagnose the likely root cause and suggest a concrete, actionable fix.',
    '',
    `Workflow: ${ctx.workflowName}`,
    `Step: "${ctx.stepName}" (type: ${ctx.stepType})`,
    `Retry attempts made: ${ctx.attempts}`,
    `Step configuration: ${truncate(JSON.stringify(ctx.stepConfig ?? {}))}`,
    `Error message: ${truncate(ctx.error)}`,
    '',
    'Respond with ONLY a single JSON object — no markdown code fences, no commentary before or after — matching exactly this shape:',
    '{"diagnosis": "<1-2 sentence explanation of the likely cause>", "suggestedFix": "<concrete next step to resolve it>", "confidence": "low" | "medium" | "high"}',
  ].join('\n')
}

function extractJsonCandidate(text: string): unknown {
  const match = /\{[\s\S]*\}/.exec(text)
  if (!match) return null
  try {
    return JSON.parse(match[0])
  } catch {
    return null
  }
}

async function requestCompletion(prompt: string): Promise<string> {
  const client = getClient()

  let response: Anthropic.Message
  try {
    response = await client.messages.create({
      model: config.ai.model,
      max_tokens: MAX_OUTPUT_TOKENS,
      messages: [{ role: 'user', content: prompt }],
    })
  } catch (err) {
    // Anthropic.APIError carries the raw upstream response (headers, request
    // id, provider-specific error body) — never forward it as-is to our own
    // API clients. Log it for operators, surface a generic message to callers.
    logger.error('Anthropic API request failed', { error: err instanceof Error ? err.message : String(err) })
    throw new LlmError('AI diagnosis is temporarily unavailable — the model service could not be reached', HTTP_STATUS.INTERNAL)
  }

  const textBlock = response.content.find((block) => block.type === 'text')
  if (textBlock?.type !== 'text') {
    throw new LlmError('Model response contained no text content', HTTP_STATUS.INTERNAL)
  }
  return textBlock.text
}

export async function analyzeFailure(ctx: FailureContext): Promise<FailureAnalysis> {
  const prompt = buildPrompt(ctx)

  const first = await requestCompletion(prompt)
  const firstParsed = analysisSchema.safeParse(extractJsonCandidate(first))
  if (firstParsed.success) return firstParsed.data

  logger.warn('LLM returned malformed failure-analysis output, retrying once', { raw: first.slice(0, 500) })

  const retryPrompt = `${prompt}\n\nYour previous response did not match the required JSON schema. Return ONLY the raw JSON object this time — no markdown, no code fences, no extra text.`
  const second = await requestCompletion(retryPrompt)
  const secondParsed = analysisSchema.safeParse(extractJsonCandidate(second))
  if (secondParsed.success) return secondParsed.data

  logger.error('LLM failure analysis returned malformed output after retry', { raw: second.slice(0, 500) })
  throw new LlmError('AI diagnosis is temporarily unavailable — the model did not return a valid response', HTTP_STATUS.INTERNAL)
}
