import type { Knex } from 'knex'
import { v4 as uuidv4 } from 'uuid'
import argon2 from 'argon2'

export async function seed(knex: Knex): Promise<void> {
  await knex('step_runs').del()
  await knex('workflow_runs').del()
  await knex('workflow_versions').del()
  await knex('schedules').del()
  await knex('webhook_triggers').del()
  await knex('workflows').del()
  await knex('users').del()
  await knex('tenants').del()

  const tenantId = uuidv4()
  const adminId = uuidv4()

  await knex('tenants').insert({
    id: tenantId,
    name: 'FlowForge Dev',
    slug: 'flowforge-dev',
    is_active: true,
  })

  const passwordHash = await argon2.hash('secret123')

  await knex('users').insert({
    id: adminId,
    tenant_id: tenantId,
    email: 'admin@flowforge.dev',
    password_hash: passwordHash,
    role: 'admin',
    is_active: true,
  })
}
