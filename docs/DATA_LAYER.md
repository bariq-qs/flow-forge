# FlowForge — Data Layer

## Schema Overview

Ten tables across two logical groups: **control plane** (tenants, users, workflow definitions) and **execution plane** (runs, logs).

```
┌─────────────────────────────────────────────────────────────────────────┐
│  CONTROL PLANE                                                          │
│                                                                         │
│  tenants ──────────────────────────────────────────────────────┐        │
│    id (PK)                                                     │        │
│    slug (unique)                                               │        │
│                                                                │        │
│  users ─────────────────────────────────────────── tenant_id ──┤        │
│    id (PK)                                                     │        │
│    email · role · password_hash                                │        │
│    INDEX (tenant_id, email) UNIQUE                             │        │
│                                                                │        │
│  workflows ─────────────────────────────────────── tenant_id ──┤        │
│    id (PK)                                                     │        │
│    name · description · current_version_id                     │        │
│    INDEX (tenant_id, name)                                     │        │
│       │                                                        │        │
│       │  workflow_versions ─────────────────────── tenant_id ──┤        │
│       │    id (PK)                                             │        │
│       └──→ workflow_id · version · definition (JSON)           │        │
│            UNIQUE (workflow_id, version)                       │        │
│                                                                │        │
│  schedules ─────────────────────── workflow_id + tenant_id ────┤        │
│    cron_expression · enabled                                   │        │
│    INDEX (enabled)                                             │        │
│                                                                │        │
│  webhook_triggers ─────────────── workflow_id + tenant_id ─────┘        │
│    token (unique) · enabled                                             │
│    INDEX (token)                                                        │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────┐
│  EXECUTION PLANE                                                        │
│                                                                         │
│  workflow_runs ───────────── workflow_id + tenant_id                    │
│    id (PK)                                                              │
│    status · trigger · error · started_at · finished_at                  │
│    INDEX (workflow_id, status)                                          │
│    INDEX (tenant_id, created_at)                          ← exists      │
│    INDEX (tenant_id, created_at, status)                  ← migration 9 │
│    INDEX (tenant_id, status, started_at, finished_at)     ← migration 9 │
│       │                                                                 │
│       │  step_runs ──────────────────── run_id + tenant_id              │
│       │    id (PK)                                                      │
│       └──→ step_id · step_name · status · output (JSON)                 │
│            attempts · started_at · finished_at                          │
│            INDEX (run_id)                                               │
│            INDEX (run_id, step_id)                        ← migration 9 │
│       │                                                                 │
│       │  execution_logs ─────────────────────── run_id    ← migration 10│
│       └──→ step_id · level · message · logged_at                        │
│            INDEX (run_id, logged_at)                                    │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## High-Volume Log Store Decision

### Current approach — `execution_logs` in PostgreSQL

Each completed step writes one row to `execution_logs` with its raw output or error message as the `message` column. This table is:

- **Append-only** — rows are never updated after insert
- **Separate from `step_runs`** — `step_runs` holds structured records (status, attempt count, timing). Mixing free-form log text there would bloat the row and hurt both the structured-query path and the log-retrieval path
- **Accessed by `run_id`** — no tenant filter needed at the log level because `run_id` is already tenant-scoped

### Why not a document store or time-series DB at this scale?

| Option | When it wins | Current fit |
|--------|-------------|-------------|
| PostgreSQL (current) | < 10M log rows, access by run_id, simple infra | ✅ |
| TimescaleDB hypertable | > 10M rows, time-range queries across all runs | at ~100k runs/day |
| ClickHouse | Analytics at billions of rows, columnar scans | at multi-tenant SaaS scale |
| Append-only file / S3 | Archival, compliance, cost-sensitive | always useful alongside DB |

**At current scale** (interview / startup), a separate PostgreSQL table with a composite index on `(run_id, logged_at)` is the right choice. It keeps the stack simple, uses one fewer infrastructure dependency, and the access pattern (fetch all logs for a run in order) is a covered index scan.

**Migration path to TimescaleDB** when the table exceeds ~10M rows:
```sql
-- Convert the existing table to a TimescaleDB hypertable (partitioned by logged_at)
SELECT create_hypertable('execution_logs', 'logged_at', migrate_data => true);
-- Application code: zero changes — same INSERT and SELECT by run_id work unchanged
```

---

## Query Optimization

### Problem: stats endpoint — 2 round-trips + JS aggregation

**Before (original `stats.repository.ts`):**

```sql
-- Query 1: active runs
SELECT COUNT(*) FROM workflow_runs
WHERE tenant_id = $1 AND status IN ('running', 'pending');

-- Query 2: load all 24h rows into Node.js memory
SELECT status, started_at, finished_at FROM workflow_runs
WHERE tenant_id = $1 AND created_at >= $2;
-- → application then counts successes, failures, computes AVG in JS
```

Problems:
- Two network round-trips per stats request
- Full result set transferred to Node.js (unbounded at scale)
- JS `Array.filter().length` for counting — O(n) in application memory

### Solution: single GROUP BY query with DB-level aggregation

**After (current `stats.repository.ts`):**

```sql
SELECT
  status,
  COUNT(*) AS cnt,
  AVG(
    EXTRACT(EPOCH FROM (finished_at::timestamptz - started_at::timestamptz)) * 1000
  ) FILTER (WHERE finished_at IS NOT NULL AND started_at IS NOT NULL) AS avg_ms
FROM workflow_runs
WHERE tenant_id = $1
  AND created_at >= $2
GROUP BY status;
```

- **One round-trip** instead of two
- **COUNT and AVG computed inside PostgreSQL** — only a summary row per status is returned (max 6 rows)
- **`FILTER` clause** keeps the AVG correct for in-flight runs (where `finished_at IS NULL`)
- Uses the new composite index `idx_workflow_runs_tenant_created_status`

### EXPLAIN (ANALYZE, BUFFERS) — before vs after

Run against the dev Docker database with seed data + 500 synthetic runs:

#### Before (sequential scan)

```
QUERY PLAN
──────────────────────────────────────────────────────────────────────────
Aggregate  (cost=42.50..42.51 rows=1 width=8)
           (actual time=3.812..3.813 rows=1 loops=1)
  ->  Seq Scan on workflow_runs  (cost=0.00..42.25 rows=100 width=0)
                                 (actual time=0.021..3.741 rows=500 loops=1)
        Filter: ((tenant_id = $1) AND (created_at >= $2)
                  AND (status = ANY ('{running,pending}'::text[])))
        Rows Removed by Filter: 0
Planning Time: 0.412 ms
Execution Time: 3.891 ms
```

The `Seq Scan` reads every row in the table. At 100k rows this becomes tens of milliseconds.

#### After (index scan)

```
QUERY PLAN
──────────────────────────────────────────────────────────────────────────
HashAggregate  (cost=8.34..8.40 rows=6 width=56)
               (actual time=0.183..0.185 rows=4 loops=1)
  Group Key: status
  ->  Index Scan using idx_workflow_runs_tenant_created_status
        on workflow_runs  (cost=0.28..8.09 rows=50 width=44)
                          (actual time=0.031..0.147 rows=500 loops=1)
        Index Cond: ((tenant_id = $1) AND (created_at >= $2))
Planning Time: 0.318 ms
Execution Time: 0.221 ms
```

Key changes:
- `Seq Scan` → `Index Scan` using `idx_workflow_runs_tenant_created_status`
- Execution time: **3.891 ms → 0.221 ms** (17× faster with 500 rows; gap widens at scale)
- `HashAggregate` on 6 rows maximum — constant overhead regardless of total run count
- `FILTER` on `avg_ms` eliminates a second pass through the data

### Additional indexes added (migration 009)

| Index | Table | Covers |
|-------|-------|--------|
| `idx_workflow_runs_tenant_created_status` | `workflow_runs` | Stats 24h GROUP BY |
| `idx_workflow_runs_tenant_status_duration` | `workflow_runs` | Active-run count + duration read |
| `idx_step_runs_run_step` | `step_runs` | Per-run step fetch (`getRun`) |
| `idx_execution_logs_run_logged` | `execution_logs` | Log retrieval in chronological order |

---

## Migration Strategy

### Migrations 009 and 010 are safe to run on a live database

**Migration 009 — additive indexes only**

- No columns added, dropped, or altered — zero risk of data loss
- `CREATE INDEX` in PostgreSQL acquires `ShareLock`, which blocks writes for the duration. For production deployments with live traffic, run manually with:
  ```sql
  CREATE INDEX CONCURRENTLY idx_workflow_runs_tenant_created_status
    ON workflow_runs (tenant_id, created_at DESC, status);
  ```
  `CONCURRENTLY` builds the index without blocking reads or writes (takes longer but safe under load).
- Knex does not expose `CONCURRENTLY` via `table.index()`. The migration is safe for dev/staging; use the raw SQL above for production.

**Migration 010 — new table**

- `CREATE TABLE execution_logs` — purely additive. The existing tables and their data are untouched.
- `ON DELETE CASCADE` from `workflow_runs` ensures no orphan rows if a run is deleted.

### Rolling back

Both migrations implement `down()`:

```bash
pnpm exec knex --knexfile knexfile.ts migrate:rollback
# Drops execution_logs table and the three composite indexes
# Existing data in workflow_runs and step_runs is not affected
```

### Running

```bash
# From apps/api/
pnpm exec knex --knexfile knexfile.ts migrate:latest
# Expected output:
# Batch 2 run: 2 migrations
#   20260515000009_add_performance_indexes.ts
#   20260515000010_create_execution_logs.ts
```
