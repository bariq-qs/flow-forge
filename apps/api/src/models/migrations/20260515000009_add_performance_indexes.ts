import type { Knex } from 'knex'

// Safe schema alteration — additive only, no columns dropped or altered.
// These composite indexes cover the three hottest query paths:
//
//  1. Stats 24h GROUP BY (tenant_id + created_at range + status grouping)
//  2. Stats duration filter (reads started_at/finished_at only for finished runs)
//  3. Per-run step lookup (replaces the single-column run_id index)
//
// In production PostgreSQL, use CREATE INDEX CONCURRENTLY to avoid table locks.
// Knex does not expose CONCURRENTLY — run manually on live databases:
//   CREATE INDEX CONCURRENTLY idx_workflow_runs_tenant_created_status ...
export async function up(knex: Knex): Promise<void> {
  await knex.schema.table('workflow_runs', (table) => {
    // Covers: WHERE tenant_id = ? AND created_at >= ? GROUP BY status
    table.index(['tenant_id', 'created_at', 'status'], 'idx_workflow_runs_tenant_created_status')

    // Covers: WHERE tenant_id = ? AND status IN (...) reading started_at, finished_at
    table.index(
      ['tenant_id', 'status', 'started_at', 'finished_at'],
      'idx_workflow_runs_tenant_status_duration',
    )
  })

  await knex.schema.table('step_runs', (table) => {
    // Covers: WHERE run_id = ? ORDER BY step_id — replaces single-column run_id index
    table.index(['run_id', 'step_id'], 'idx_step_runs_run_step')
  })
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.table('workflow_runs', (table) => {
    table.dropIndex([], 'idx_workflow_runs_tenant_created_status')
    table.dropIndex([], 'idx_workflow_runs_tenant_status_duration')
  })

  await knex.schema.table('step_runs', (table) => {
    table.dropIndex([], 'idx_step_runs_run_step')
  })
}
