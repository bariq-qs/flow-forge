import 'dotenv/config'
import { db } from '../../src/config/database'
import { buildApp } from '../../src/app'
import { hashPassword } from '../../src/pkg/hash'
import { signToken } from '../../src/pkg/jwt'
import { v4 as uuidv4 } from 'uuid'
import type { FastifyInstance } from 'fastify'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-secret-key-at-least-16-chars'

export async function createTestApp(): Promise<FastifyInstance> {
  const app = await buildApp()
  await db.migrate.latest()
  return app
}

export async function cleanupApp(app: FastifyInstance): Promise<void> {
  await db.migrate.rollback(undefined, true)
  await app.close()
}

export interface TestTenant {
  id: string
  slug: string
}

export interface TestUser {
  id: string
  tenantId: string
  email: string
  role: 'admin' | 'editor' | 'viewer'
  token: string
}

export async function seedTenant(slug = 'test-tenant'): Promise<TestTenant> {
  const id = uuidv4()
  await db('tenants').insert({ id, name: 'Test Tenant', slug, is_active: true })
  return { id, slug }
}

export async function seedUser(
  tenantId: string,
  role: 'admin' | 'editor' | 'viewer' = 'admin',
  email = `${role}-${uuidv4()}@test.com`,
): Promise<TestUser> {
  const id = uuidv4()
  const passwordHash = await hashPassword('password123')
  await db('users').insert({ id, tenant_id: tenantId, email, password_hash: passwordHash, role, is_active: true })

  const token = signToken({ sub: id, tenantId, role })
  return { id, tenantId, email, role, token }
}
