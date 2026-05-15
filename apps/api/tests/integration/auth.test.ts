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

describe('POST /api/v1/auth/signin', () => {
  it('returns 200 with accessToken on valid credentials', async () => {
    const tenant = await seedTenant('auth-tenant-1')
    const user = await seedUser(tenant.id, 'admin', 'admin@test.com')

    const res = await supertest(app.server)
      .post('/api/v1/auth/signin')
      .send({ email: user.email, password: 'password123' })

    expect(res.status).toBe(200)
    expect(res.body.status).toBe('success')
    expect(res.body.data.accessToken).toBeDefined()
  })

  it('returns 401 on wrong password', async () => {
    const tenant = await seedTenant('auth-tenant-2')
    await seedUser(tenant.id, 'admin', 'wrong@test.com')

    const res = await supertest(app.server)
      .post('/api/v1/auth/signin')
      .send({ email: 'wrong@test.com', password: 'bad-password' })

    expect(res.status).toBe(401)
    expect(res.body.status).toBe('error')
  })

  it('returns 400 on missing email', async () => {
    const res = await supertest(app.server)
      .post('/api/v1/auth/signin')
      .send({ password: 'abc' })

    expect(res.status).toBe(400)
  })

  it('returns 401 on unknown email', async () => {
    const res = await supertest(app.server)
      .post('/api/v1/auth/signin')
      .send({ email: 'nobody@nowhere.com', password: 'irrelevant' })

    expect(res.status).toBe(401)
  })
})

describe('GET /api/v1/auth/me', () => {
  it('returns user profile for valid token', async () => {
    const tenant = await seedTenant('auth-me-tenant')
    const user = await seedUser(tenant.id, 'editor', 'me@test.com')

    const res = await supertest(app.server)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${user.token}`)

    expect(res.status).toBe(200)
    expect(res.body.data.email).toBe(user.email)
    expect(res.body.data.role).toBe('editor')
  })

  it('returns 401 without token', async () => {
    const res = await supertest(app.server).get('/api/v1/auth/me')
    expect(res.status).toBe(401)
  })

  it('returns 401 with malformed token', async () => {
    const res = await supertest(app.server)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not.a.real.token')
    expect(res.status).toBe(401)
  })
})

describe('POST /api/v1/auth/signout', () => {
  it('returns 200 for authenticated user', async () => {
    const tenant = await seedTenant('auth-so-tenant')
    const user = await seedUser(tenant.id)

    const res = await supertest(app.server)
      .post('/api/v1/auth/signout')
      .set('Authorization', `Bearer ${user.token}`)

    expect(res.status).toBe(200)
    expect(res.body.status).toBe('success')
  })
})
