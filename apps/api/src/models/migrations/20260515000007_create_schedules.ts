import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('schedules', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid())
    table.uuid('workflow_id').notNullable().references('id').inTable('workflows').onDelete('CASCADE')
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE')
    table.string('cron_expression', 100).notNullable()
    table.boolean('enabled').notNullable().defaultTo(true)
    table.timestamp('last_run_at').nullable()
    table.timestamps(true, true)
    table.index(['tenant_id'])
    table.index(['enabled'])
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('schedules')
}
