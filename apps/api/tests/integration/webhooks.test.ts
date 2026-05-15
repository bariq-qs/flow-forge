import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import supertest from 'supertest'
import { v4 as uuidv4 } from 'uuid'
import type { FastifyInstance } from 'fastify'
import { createTestApp, cleanupApp, seedTenant, seedUser } from '../helper/setup'
import { db } from '../../src/config/database'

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

async function setupWebhook() {
  const tenant = await seedTenant(`wh-${Date.now()}`)
  const admin = await seedUser(tenant.id)

  const wf = await supertest(app.server)
    .post('/api/v1/workflows')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Webhook WF', definition: simpleDag })

  const workflowId = wf.body.data.id
  const token = uuidv4()

  await db('webhook_triggers').insert({
    id: uuidv4(),
    workflow_id: workflowId,
    tenant_id: tenant.id,
    token,
    enabled: true,
  })

  return { tenant, admin, workflowId, token }
}

describe('POST /api/v1/webhooks/:token', () => {
  it('triggers a run with a valid token', async () => {
    const { token } = await setupWebhook()

    const res = await supertest(app.server)
      .post(`/api/v1/webhooks/${token}`)

    expect(res.status).toBe(201)
    expect(res.body.data.trigger).toBe('webhook')
  })

  it('returns 401 for an unknown token', async () => {
    const res = await supertest(app.server)
      .post('/api/v1/webhooks/totally-invalid-token')

    expect(res.status).toBe(401)
  })

  it('returns 400 for a disabled webhook', async () => {
    const { workflowId, tenant } = await setupWebhook()
    const disabledToken = uuidv4()

    await db('webhook_triggers').insert({
      id: uuidv4(),
      workflow_id: workflowId,
      tenant_id: tenant.id,
      token: disabledToken,
      enabled: false,
    })

    const res = await supertest(app.server)
      .post(`/api/v1/webhooks/${disabledToken}`)

    expect(res.status).toBe(400)
  })
})
