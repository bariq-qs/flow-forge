import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('users', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid())
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE')
    table.string('email', 255).notNullable()
    table.string('password_hash', 255).notNullable()
    table.enum('role', ['admin', 'editor', 'viewer']).notNullable().defaultTo('viewer')
    table.boolean('is_active').notNullable().defaultTo(true)
    table.timestamps(true, true)
    table.unique(['tenant_id', 'email'])
    table.index(['tenant_id'])
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('users')
}
