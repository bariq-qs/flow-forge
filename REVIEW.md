# Code Review Exercise

> The interview brief calls for reviewing "a deliberately flawed code snippet, provided separately." No snippet was supplied alongside this repo, so I authored one myself — a plausible pull request against this exact codebase (same handler/repository/route split, same Knex/Fastify conventions) with several realistic defects planted on purpose. Reviewed below exactly as I'd review a teammate's PR before approving it.

## The PR under review

**Title:** `Add bulk delete for workflows`
**Files changed:** `src/modules/v1/internal/workflows/workflows.bulk.ts` (new), `workflows.route.ts` (+1 line)

```ts
// src/modules/v1/internal/workflows/workflows.bulk.ts
import type { FastifyRequest, FastifyReply } from 'fastify'
import { db } from '../../../../config/database'

export async function bulkDeleteHandler(req: FastifyRequest, reply: FastifyReply) {
  const { ids } = req.body as { ids: string[] }

  let deletedCount = 0
  try {
    for (const id of ids) {
      const query = `DELETE FROM workflows WHERE id = '${id}'`
      await db.raw(query)
      deletedCount++
    }
  } catch (err) {
    console.log('bulk delete failed', err)
  }

  reply.send({ status: 'success', message: `Deleted ${ids.length} workflows` })
}
```

```ts
// workflows.route.ts — added line
app.post('/api/v1/workflows/bulk-delete', { preHandler: [verifyTokenMiddleware] }, bulkDeleteHandler)
```

---

## Review

Thanks for picking this up — bulk delete is genuinely useful, but I can't approve this as-is. There are two critical security issues and enough correctness problems that I'd want a second pass before this goes anywhere near main. Details below, roughly in the order I'd want them fixed.

### 🔴 Critical — SQL injection

```ts
const query = `DELETE FROM workflows WHERE id = '${id}'`
await db.raw(query)
```

`id` comes straight from `req.body` and is spliced into raw SQL with no escaping. `POST { "ids": ["x'; DROP TABLE workflows; --"] }` runs whatever the caller wants. We use Knex everywhere else specifically to avoid hand-rolled SQL — this should be:

```ts
await db('workflows').where({ id, tenant_id: tenantId }).del()
```

or, batched (see below), `db('workflows').whereIn('id', ids).where({ tenant_id: tenantId }).del()`. There's no scenario where raw string interpolation into SQL is the right call here.

### 🔴 Critical — no tenant scoping

Every other query in this codebase filters by `tenant_id` (see `workflows.repository.ts` — `getWorkflow`, `listWorkflows`, etc. all scope on it). This one doesn't. Right now, any authenticated user from **any tenant** can delete **any workflow in the system** just by guessing or enumerating UUIDs — this is exactly the isolation guarantee the multi-tenant design depends on, and it's silently broken here. `req.tenantId` (set by `tenantMiddleware`) needs to be part of the `WHERE`, not just the auth check.

### 🔴 Critical — missing RBAC check

The route only applies `verifyTokenMiddleware`. It's missing `tenantMiddleware` (see above) and `checkRole('admin')`. As written, a **Viewer** — a role that's supposed to be read-only per the spec — can delete every workflow in their tenant. Every other mutating route in this module (`create`, `update`, `delete`, `rollback`) requires `checkRole('admin', 'editor')` or `checkRole('admin')`; this one requires nothing beyond "logged in."

### 🟠 High — errors are swallowed and reported as success

```ts
} catch (err) {
  console.log('bulk delete failed', err)
}

reply.send({ status: 'success', message: `Deleted ${ids.length} workflows` })
```

If the loop throws on the very first `id` — including from the SQL injection issue above producing a syntax error, or just a not-found id — we log it to stdout and then unconditionally tell the client "success." The client has no way to know the operation partially or completely failed. At minimum this needs to propagate the error (let Fastify's error handler produce a proper 4xx/5xx), and it should use `logger.error` (winston), not `console.log` — nothing here would show up in the app's actual log files/rotation.

### 🟠 High — reported count is wrong even on the happy path

The response says `Deleted ${ids.length} workflows`, but `ids.length` is the number *requested*, not the number *deleted* — `deletedCount` is tracked and then never used. If three of ten ids don't exist (Knex silently deletes 0 rows for a non-matching id, no error), the response still claims "Deleted 10 workflows."

### 🟡 Medium — no input validation

`const { ids } = req.body as { ids: string[] }` is a type assertion, not a runtime check. If `ids` is missing, not an array, empty, or contains non-UUID garbage, this throws deep inside the loop (or silently no-ops) instead of failing fast with a clear 400. Every other route in this module validates its body against a Zod schema in `workflows.validation.ts` — this should do the same, e.g. `z.object({ ids: z.array(z.string().uuid()).min(1).max(100) })`. The `max(100)` also covers the next point.

### 🟡 Medium — N+1 queries, no batching, no transaction

Looping a single `DELETE ... WHERE id = ...` per id means 100 ids is 100 round-trips to Postgres, each awaited sequentially. This should be one query:

```ts
await db('workflows').whereIn('id', ids).where({ tenant_id: tenantId }).del()
```

Beyond performance, doing it as a loop also means a failure partway through leaves the operation half-done with no way to know which ids succeeded (compounded by the swallowed-error bug above). A single statement is atomic; if partial success needs to be reported, wrap it in `db.transaction(...)` and decide explicitly whether partial failure should roll back.

### 🟡 Medium — no size limit on the request

Nothing stops a client from sending an `ids` array with 100,000 entries, holding a DB connection (or 100k of them, per the loop) for an unbounded amount of time. Cap it (see the Zod `max(100)` above) — bulk endpoints need an explicit ceiling.

### 🔵 Low — cascade behavior isn't called out

`workflows` cascades to `workflow_versions` → `workflow_versions` cascades to nothing further, but `workflow_runs`/`step_runs` reference `workflow_id`/`version_id` with `ON DELETE CASCADE` too (see the migrations). Deleting a workflow silently wipes its entire run history — that may be intended, but it's a significant, irreversible side effect for a "bulk delete" button to have with no confirmation step or soft-delete option. Worth a product conversation, not necessarily a blocker, but it should at least be mentioned in the PR description so reviewers and QA know to expect it.

---

## Suggested fix

Rewritten to match the codebase's existing conventions (validation schema, tenant scoping, RBAC, batched query, proper error propagation):

```ts
// workflows.validation.ts
export const bulkDeleteSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
})

// workflows.repository.ts
export async function bulkDeleteWorkflows(tenantId: string, ids: string[]): Promise<number> {
  return db('workflows').where('tenant_id', tenantId).whereIn('id', ids).del()
}

// workflows.handler.ts
export async function bulkDeleteHandler(
  req: FastifyRequest<{ Body: BulkDeleteInput }>,
  reply: FastifyReply,
): Promise<void> {
  const deletedCount = await bulkDeleteWorkflows(req.tenantId, req.body.ids)
  reply.send(successResponse({ deletedCount }, `Deleted ${deletedCount} workflow(s)`))
}

// workflows.route.ts
app.post<{ Body: BulkDeleteInput }>(
  '/api/v1/workflows/bulk-delete',
  { preHandler: [...auth, checkRole('admin')], schema: { tags: ['Workflows'], security } },
  bulkDeleteHandler,
)
```

## Verdict

**Request changes.** The SQL injection and missing tenant scoping are both severe enough that this can't merge even as a draft/behind-a-flag — they're exploitable by any authenticated user today. Happy to pair on the rewrite if useful; the shape above is a fairly mechanical adaptation of the patterns already used by every sibling endpoint in this module.
