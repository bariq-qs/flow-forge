import type { Knex } from 'knex'

// Separate append-only store for high-volume execution log lines.
//
// Design decisions:
//  - No tenant_id column: access is always via run_id, which is already
//    tenant-scoped. Omitting tenant_id keeps rows smaller and avoids
//    redundant filtering on the hot write path.
//  - No updated_at: rows are never mutated after insert (append-only).
//    This is intentional — it makes future table partitioning by logged_at safe.
//  - Separate from step_runs: step_runs holds structured records (status,
//    attempts, timing). Mixing free-form log lines there would bloat the row
//    and hurt both access patterns.
//
// Scale note: at high volume (>10M rows), migrate this table to a TimescaleDB
// hypertable or ClickHouse. The access pattern (INSERT + SELECT by run_id) maps
// directly to both engines with minimal query changes.
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('execution_logs', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid())
    table.uuid('run_id').notNullable().references('id').inTable('workflow_runs').onDelete('CASCADE')
    table.string('step_id', 255).notNullable()
    table.string('level', 10).notNullable().defaultTo('info')   // info | warn | error | debug
    table.text('message').notNullable()
    table.timestamp('logged_at').notNullable().defaultTo(knex.fn.now())

    // Primary read pattern: fetch all logs for a run in chronological order
    table.index(['run_id', 'logged_at'], 'idx_execution_logs_run_logged')
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('execution_logs')
}
