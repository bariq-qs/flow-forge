import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('webhook_triggers', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid())
    table.uuid('workflow_id').notNullable().references('id').inTable('workflows').onDelete('CASCADE')
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE')
    table.string('token', 64).notNullable().unique()
    table.boolean('enabled').notNullable().defaultTo(true)
    table.timestamps(true, true)
    table.index(['token'])
    table.index(['tenant_id'])
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('webhook_triggers')
}
