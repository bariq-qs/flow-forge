import type { Knex } from 'knex'

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('workflow_versions', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid())
    table.uuid('workflow_id').notNullable().references('id').inTable('workflows').onDelete('CASCADE')
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE')
    table.integer('version').notNullable()
    table.text('definition').notNullable()    // JSON string (JSONB on PG, text on SQLite)
    table.uuid('created_by').notNullable().references('id').inTable('users')
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now())
    table.unique(['workflow_id', 'version'])
    table.index(['workflow_id'])
    table.index(['tenant_id'])
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('workflow_versions')
}
