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

const simpleDag = {
  steps: [{ id: 's1', type: 'delay', name: 'Wait', config: { ms: 5 } }],
  edges: [],
}

async function setupWorkflow() {
  const tenant = await seedTenant(`run-${Date.now()}`)
  const admin = await seedUser(tenant.id)
  const wf = await supertest(app.server)
    .post('/api/v1/workflows')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Run Test WF', definition: simpleDag })
  return { tenant, admin, workflowId: wf.body.data.id }
}

describe('POST /api/v1/workflows/:id/trigger', () => {
  it('triggers a run and returns 201 with run data', async () => {
    const { admin, workflowId } = await setupWorkflow()

    const res = await supertest(app.server)
      .post(`/api/v1/workflows/${workflowId}/trigger`)
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(201)
    expect(res.body.data.workflowId).toBe(workflowId)
    expect(['success', 'failed', 'running']).toContain(res.body.data.status)
  })

  it('returns 403 for viewer role', async () => {
    const { tenant, workflowId } = await setupWorkflow()
    const viewer = await seedUser(tenant.id, 'viewer')

    const res = await supertest(app.server)
      .post(`/api/v1/workflows/${workflowId}/trigger`)
      .set('Authorization', `Bearer ${viewer.token}`)

    expect(res.status).toBe(403)
  })
})

describe('GET /api/v1/workflows/:id/runs', () => {
  it('lists runs for a workflow', async () => {
    const { admin, workflowId } = await setupWorkflow()

    await supertest(app.server)
      .post(`/api/v1/workflows/${workflowId}/trigger`)
      .set('Authorization', `Bearer ${admin.token}`)

    const res = await supertest(app.server)
      .get(`/api/v1/workflows/${workflowId}/runs`)
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(200)
    expect(res.body.data.length).toBeGreaterThanOrEqual(1)
    expect(res.body.meta).toBeDefined()
  })
})

describe('GET /api/v1/runs/:runId', () => {
  it('returns run detail including step results', async () => {
    const { admin, workflowId } = await setupWorkflow()

    const trigger = await supertest(app.server)
      .post(`/api/v1/workflows/${workflowId}/trigger`)
      .set('Authorization', `Bearer ${admin.token}`)

    const runId = trigger.body.data.id

    const res = await supertest(app.server)
      .get(`/api/v1/runs/${runId}`)
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(200)
    expect(res.body.data.id).toBe(runId)
    expect(Array.isArray(res.body.data.steps)).toBe(true)
  })
})
