import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('step_runs', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid())
    table.uuid('run_id').notNullable().references('id').inTable('workflow_runs').onDelete('CASCADE')
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE')
    table.string('step_id', 255).notNullable()
    table.string('step_name', 255).notNullable()
    table.enum('status', ['pending', 'running', 'success', 'failed', 'skipped']).notNullable().defaultTo('pending')
    table.text('output').nullable()           // JSON string
    table.text('error').nullable()
    table.integer('attempts').notNullable().defaultTo(0)
    table.timestamp('started_at').nullable()
    table.timestamp('finished_at').nullable()
    table.index(['run_id'])
    table.index(['tenant_id'])
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('step_runs')
}
