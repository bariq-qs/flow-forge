// End-to-end: drives a full workflow run through the public HTTP API only
// (sign in → create workflow → trigger → list runs → read run detail),
// exercising the DAG parser/validator/sorter, the parallel executor, retry
// logic, and persistence together — not just one layer in isolation.
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import supertest from 'supertest'
import type { FastifyInstance } from 'fastify'
import { createTestApp, cleanupApp, seedTenant, seedUser } from '../helper/setup'

let app: FastifyInstance

beforeAll(async () => {
  app = await createTestApp()
})

afterAll(async () => {
  await cleanupApp(app)
})

describe('Full workflow run (E2E)', () => {
  it('executes a multi-step DAG end to end, respecting dependency order', async () => {
    const tenant = await seedTenant(`e2e-${Date.now()}`)
    const admin = await seedUser(tenant.id)

    // s1 and s2 have no dependencies and run in the same layer (parallel);
    // s3 depends on both and must not start until they've both finished.
    const dag = {
      steps: [
        { id: 's1', type: 'delay', name: 'Fetch A', config: { ms: 30 } },
        { id: 's2', type: 'script', name: 'Fetch B', config: { code: 'return 1' } },
        { id: 's3', type: 'script', name: 'Combine', config: { code: 'return 2' } },
      ],
      edges: [
        { from: 's1', to: 's3' },
        { from: 's2', to: 's3' },
      ],
      timeout: 10_000,
    }

    const createRes = await supertest(app.server)
      .post('/api/v1/workflows')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'E2E Full Run', definition: dag })
    expect(createRes.status).toBe(201)
    const workflowId = createRes.body.data.id as string

    const triggerRes = await supertest(app.server)
      .post(`/api/v1/workflows/${workflowId}/trigger`)
      .set('Authorization', `Bearer ${admin.token}`)
    expect(triggerRes.status).toBe(201)
    expect(triggerRes.body.data.status).toBe('success')
    const runId = triggerRes.body.data.id as string

    // The run shows up in the workflow's run history.
    const listRes = await supertest(app.server)
      .get(`/api/v1/workflows/${workflowId}/runs`)
      .set('Authorization', `Bearer ${admin.token}`)
    expect(listRes.status).toBe(200)
    expect(listRes.body.data.map((r: { id: string }) => r.id)).toContain(runId)

    // Full step-level detail is retrievable and every step succeeded.
    const detailRes = await supertest(app.server)
      .get(`/api/v1/runs/${runId}`)
      .set('Authorization', `Bearer ${admin.token}`)
    expect(detailRes.status).toBe(200)

    const steps = detailRes.body.data.steps as Array<{
      stepId: string
      status: string
      startedAt: string
      finishedAt: string
    }>
    expect(steps).toHaveLength(3)
    expect(steps.every((s) => s.status === 'success')).toBe(true)

    const byId = Object.fromEntries(steps.map((s) => [s.stepId, s]))

    // s3 must not have started before its dependencies finished — proves the
    // topological sort + layered executor actually enforced the edges,
    // not just that all three steps happened to run and succeed.
    expect(new Date(byId.s3.startedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(byId.s1.finishedAt).getTime(),
    )
    expect(new Date(byId.s3.startedAt).getTime()).toBeGreaterThanOrEqual(
      new Date(byId.s2.finishedAt).getTime(),
    )
  })

  it('retries a failing step per its retryConfig and reports final failure', async () => {
    const tenant = await seedTenant(`e2e-retry-${Date.now()}`)
    const admin = await seedUser(tenant.id)

    const dag = {
      steps: [
        {
          id: 's1',
          type: 'script',
          name: 'Always Fails',
          config: { code: "throw new Error('boom')" },
          retryConfig: { maxRetries: 2, initialDelay: 1, backoffMultiplier: 1, maxDelay: 5 },
        },
      ],
      edges: [],
    }

    const createRes = await supertest(app.server)
      .post('/api/v1/workflows')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'E2E Retry Run', definition: dag })
    const workflowId = createRes.body.data.id as string

    const triggerRes = await supertest(app.server)
      .post(`/api/v1/workflows/${workflowId}/trigger`)
      .set('Authorization', `Bearer ${admin.token}`)
    expect(triggerRes.body.data.status).toBe('failed')
    const runId = triggerRes.body.data.id as string

    const detailRes = await supertest(app.server)
      .get(`/api/v1/runs/${runId}`)
      .set('Authorization', `Bearer ${admin.token}`)

    const [step] = detailRes.body.data.steps as Array<{ status: string; attempts: number; error: string }>
    expect(step.status).toBe('failed')
    // 1 initial attempt + 2 retries
    expect(step.attempts).toBe(3)
    expect(step.error).toContain('boom')
  })
})
