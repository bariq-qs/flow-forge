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
  steps: [{ id: 's1', type: 'delay', name: 'Wait', config: { ms: 10 } }],
  edges: [],
}

async function createWorkflow(token: string, overrides = {}) {
  return supertest(app.server)
    .post('/api/v1/workflows')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Test Workflow', definition: simpleDag, ...overrides })
}

describe('Workflow CRUD', () => {
  it('creates a workflow and returns 201', async () => {
    const tenant = await seedTenant('wf-create')
    const admin = await seedUser(tenant.id, 'admin')

    const res = await createWorkflow(admin.token)
    expect(res.status).toBe(201)
    expect(res.body.data.name).toBe('Test Workflow')
    expect(res.body.data.currentVersionId).toBeDefined()
  })

  it('lists workflows with pagination', async () => {
    const tenant = await seedTenant('wf-list')
    const admin = await seedUser(tenant.id, 'admin')
    await createWorkflow(admin.token, { name: 'WF A' })
    await createWorkflow(admin.token, { name: 'WF B' })

    const res = await supertest(app.server)
      .get('/api/v1/workflows?page=1&limit=10')
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(200)
    expect(res.body.data.length).toBeGreaterThanOrEqual(2)
    expect(res.body.meta.total).toBeGreaterThanOrEqual(2)
  })

  it('gets a single workflow by id', async () => {
    const tenant = await seedTenant('wf-get')
    const admin = await seedUser(tenant.id)
    const create = await createWorkflow(admin.token)
    const id = create.body.data.id

    const res = await supertest(app.server)
      .get(`/api/v1/workflows/${id}`)
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(200)
    expect(res.body.data.id).toBe(id)
  })

  it('returns 404 for unknown workflow id', async () => {
    const tenant = await seedTenant('wf-404')
    const admin = await seedUser(tenant.id)

    const res = await supertest(app.server)
      .get(`/api/v1/workflows/00000000-0000-0000-0000-000000000000`)
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(404)
  })

  it('updates workflow and creates new version', async () => {
    const tenant = await seedTenant('wf-update')
    const admin = await seedUser(tenant.id)
    const create = await createWorkflow(admin.token)
    const id = create.body.data.id
    const v1 = create.body.data.currentVersionId

    const update = await supertest(app.server)
      .put(`/api/v1/workflows/${id}`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ name: 'Updated', definition: simpleDag })

    expect(update.status).toBe(200)
    expect(update.body.data.name).toBe('Updated')
    expect(update.body.data.currentVersionId).not.toBe(v1)
  })

  it('deletes a workflow', async () => {
    const tenant = await seedTenant('wf-delete')
    const admin = await seedUser(tenant.id)
    const create = await createWorkflow(admin.token)
    const id = create.body.data.id

    const del = await supertest(app.server)
      .delete(`/api/v1/workflows/${id}`)
      .set('Authorization', `Bearer ${admin.token}`)
    expect(del.status).toBe(204)

    const get = await supertest(app.server)
      .get(`/api/v1/workflows/${id}`)
      .set('Authorization', `Bearer ${admin.token}`)
    expect(get.status).toBe(404)
  })
})

describe('Workflow versioning', () => {
  it('lists all versions of a workflow', async () => {
    const tenant = await seedTenant('wf-ver-list')
    const admin = await seedUser(tenant.id)
    const create = await createWorkflow(admin.token)
    const id = create.body.data.id
    await supertest(app.server).put(`/api/v1/workflows/${id}`).set('Authorization', `Bearer ${admin.token}`).send({ definition: simpleDag })

    const res = await supertest(app.server)
      .get(`/api/v1/workflows/${id}/versions`)
      .set('Authorization', `Bearer ${admin.token}`)

    expect(res.status).toBe(200)
    expect(res.body.data.length).toBe(2)
  })

  it('rolls back to a previous version', async () => {
    const tenant = await seedTenant('wf-rollback')
    const admin = await seedUser(tenant.id)
    const create = await createWorkflow(admin.token)
    const id = create.body.data.id
    const v1Id = create.body.data.currentVersionId

    await supertest(app.server).put(`/api/v1/workflows/${id}`).set('Authorization', `Bearer ${admin.token}`).send({ definition: simpleDag })

    const rb = await supertest(app.server)
      .post(`/api/v1/workflows/${id}/rollback`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ versionId: v1Id })

    expect(rb.status).toBe(200)
    expect(rb.body.data.currentVersionId).toBe(v1Id)
  })
})

describe('Multi-tenant isolation', () => {
  it('cannot access another tenant\'s workflow', async () => {
    const t1 = await seedTenant('wf-iso-1')
    const t2 = await seedTenant('wf-iso-2')
    const admin1 = await seedUser(t1.id)
    const admin2 = await seedUser(t2.id)

    const create = await createWorkflow(admin1.token)
    const id = create.body.data.id

    const res = await supertest(app.server)
      .get(`/api/v1/workflows/${id}`)
      .set('Authorization', `Bearer ${admin2.token}`)

    expect(res.status).toBe(404)
  })
})

describe('RBAC on workflows', () => {
  it('viewer cannot create a workflow', async () => {
    const tenant = await seedTenant('wf-rbac')
    const viewer = await seedUser(tenant.id, 'viewer')

    const res = await createWorkflow(viewer.token)
    expect(res.status).toBe(403)
  })

  it('viewer cannot delete a workflow', async () => {
    const tenant = await seedTenant('wf-rbac-del')
    const admin = await seedUser(tenant.id)
    const viewer = await seedUser(tenant.id, 'viewer')
    const create = await createWorkflow(admin.token)

    const res = await supertest(app.server)
      .delete(`/api/v1/workflows/${create.body.data.id}`)
      .set('Authorization', `Bearer ${viewer.token}`)

    expect(res.status).toBe(403)
  })
})
