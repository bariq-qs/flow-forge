import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('workflows', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid())
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE')
    table.string('name', 255).notNullable()
    table.text('description').nullable()
    table.uuid('current_version_id').nullable()
    table.uuid('created_by').notNullable().references('id').inTable('users')
    table.timestamps(true, true)
    table.index(['tenant_id'])
    table.index(['tenant_id', 'name'])
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('workflows')
}
