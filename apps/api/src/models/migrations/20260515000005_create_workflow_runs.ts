import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('workflow_runs', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid())
    table.uuid('workflow_id').notNullable().references('id').inTable('workflows').onDelete('CASCADE')
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE')
    table.uuid('version_id').notNullable().references('id').inTable('workflow_versions')
    table.enum('status', ['pending', 'running', 'success', 'failed', 'timeout', 'cancelled']).notNullable().defaultTo('pending')
    table.enum('trigger', ['manual', 'schedule', 'webhook']).notNullable().defaultTo('manual')
    table.text('error').nullable()
    table.timestamp('started_at').nullable()
    table.timestamp('finished_at').nullable()
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
    table.index(['tenant_id'])
    table.index(['workflow_id', 'status'])
    table.index(['tenant_id', 'created_at'])
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('workflow_runs')
}
