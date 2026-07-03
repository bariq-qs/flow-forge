import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from 'vitest'
import supertest from 'supertest'
import type { FastifyInstance } from 'fastify'
import { createTestApp, cleanupApp, seedTenant, seedUser } from '../helper/setup'

const analyzeFailureMock = vi.fn()

vi.mock('../../src/pkg/llm', () => ({
  analyzeFailure: (...args: unknown[]) => analyzeFailureMock(...args),
}))

let app: FastifyInstance

beforeAll(async () => {
  app = await createTestApp()
})

afterAll(async () => {
  await cleanupApp(app)
})

beforeEach(() => {
  analyzeFailureMock.mockReset()
  analyzeFailureMock.mockResolvedValue({
    diagnosis: 'The script step threw an uncaught error.',
    suggestedFix: 'Wrap the risky call in a try/catch and return a structured error.',
    confidence: 'high',
  })
})

const failingDag = {
  steps: [{ id: 's1', type: 'script', name: 'Boom', config: { code: "throw new Error('boom')" } }],
  edges: [],
}

const successDag = {
  steps: [{ id: 's1', type: 'delay', name: 'Wait', config: { ms: 1 } }],
  edges: [],
}

async function setupAndTrigger(dag: object) {
  const tenant = await seedTenant(`analyze-${Date.now()}-${Math.random()}`)
  const admin = await seedUser(tenant.id)

  const wf = await supertest(app.server)
    .post('/api/v1/workflows')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Analyze Test WF', definition: dag })

  const trigger = await supertest(app.server)
    .post(`/api/v1/workflows/${wf.body.data.id}/trigger`)
    .set('Authorization', `Bearer ${admin.token}`)

  return { admin, runId: trigger.body.data.id as string, status: trigger.body.data.status as string }
}

describe('POST /api/v1/runs/:runId/analyze', () => {
  it('returns an AI diagnosis for a failed run', async () => {
    const { admin, runId, status } = await setupAndTrigger(failingDag)
    expect(status).toBe('failed')

    const res = await supertest(app.server)
      .post(`/api/v1/runs/${runId}/analyze`)
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(200)
    expect(res.body.data.runId).toBe(runId)
    expect(res.body.data.diagnosis).toContain('uncaught error')
    expect(res.body.data.confidence).toBe('high')
    expect(analyzeFailureMock).toHaveBeenCalledTimes(1)
    expect(analyzeFailureMock.mock.calls[0][0]).toMatchObject({
      stepName: 'Boom',
      stepType: 'script',
    })
  })

  it('returns 400 when the run did not fail', async () => {
    const { admin, runId, status } = await setupAndTrigger(successDag)
    expect(status).toBe('success')

    const res = await supertest(app.server)
      .post(`/api/v1/runs/${runId}/analyze`)
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(400)
    expect(analyzeFailureMock).not.toHaveBeenCalled()
  })

  it('returns 404 for a run in another tenant', async () => {
    const { runId } = await setupAndTrigger(failingDag)
    const otherTenant = await seedTenant(`other-${Date.now()}`)
    const otherAdmin = await seedUser(otherTenant.id)

    const res = await supertest(app.server)
      .post(`/api/v1/runs/${runId}/analyze`)
      .set('Authorization', `Bearer ${otherAdmin.token}`)

    expect(res.status).toBe(404)
  })

  // Regression guard: app.setErrorHandler/setNotFoundHandler must be registered
  // before plugins/routes, or Fastify silently falls back to its default
  // {statusCode, error, message} shape instead of the app's {status, message}
  // envelope (discovered via manual QA of this endpoint).
  it('uses the app-wide error envelope, not Fastify\'s default shape', async () => {
    const { admin } = await setupAndTrigger(successDag)

    const res = await supertest(app.server)
      .get('/api/v1/runs/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ status: 'error', message: expect.any(String) })
    expect(res.body.statusCode).toBeUndefined()
    expect(res.body.error).toBeUndefined()
  })

  it('surfaces a 500 when the model keeps returning malformed output', async () => {
    const error = Object.assign(new Error('AI diagnosis is temporarily unavailable'), { statusCode: 500 })
    analyzeFailureMock.mockRejectedValueOnce(error)

    const { admin, runId } = await setupAndTrigger(failingDag)

    const res = await supertest(app.server)
      .post(`/api/v1/runs/${runId}/analyze`)
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(500)
  })
})
