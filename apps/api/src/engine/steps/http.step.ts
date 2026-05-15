import { request } from 'undici'
import type { HttpConfig } from '../../interface/workflow.interface'

export interface HttpStepResult {
  statusCode: number
  headers: Record<string, string | string[] | undefined>
  body: unknown
}

export async function executeHttpStep(config: HttpConfig): Promise<HttpStepResult> {
  const { url, method, headers = {}, body, timeoutMs = 30000 } = config

  const hasBody = body !== undefined && !['GET', 'DELETE'].includes(method)

  const { statusCode, headers: resHeaders, body: resBody } = await request(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: hasBody ? JSON.stringify(body) : undefined,
    bodyTimeout: timeoutMs,
    headersTimeout: timeoutMs,
  })

  let parsedBody: unknown
  const rawText = await resBody.text()
  try {
    parsedBody = JSON.parse(rawText)
  } catch {
    parsedBody = rawText
  }

  if (statusCode >= 400) {
    throw new Error(`HTTP step failed with status ${statusCode}: ${JSON.stringify(parsedBody)}`)
  }

  return {
    statusCode,
    headers: resHeaders as Record<string, string | string[] | undefined>,
    body: parsedBody,
  }
}
