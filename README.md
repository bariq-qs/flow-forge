# FlowForge

Multi-tenant workflow orchestration engine — DAG-based, real-time, with a live monitoring dashboard.

---

## Table of Contents

- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Option A — Local Development](#option-a--local-development)
- [Option B — Docker Full Stack](#option-b--docker-full-stack)
- [Environment Variables](#environment-variables)
- [Default Login](#default-login)
- [Running Tests](#running-tests)
- [Project Structure](#project-structure)
- [Additional Documentation](#additional-documentation)
- [Trade-offs & What I'd Improve](#trade-offs--what-id-improve)

---

## Architecture

```
┌─────────────────────────────────────────────────┐
│                 Browser :5173 / :80              │
│         React 18 + Vite + Tailwind + shadcn      │
│     reactflow DAG canvas · WebSocket live feed   │
└──────────────────────┬──────────────────────────┘
                       │ HTTP + WebSocket /api
┌──────────────────────▼──────────────────────────┐
│              Fastify API :3000                   │
│   JWT auth · multi-tenant · DAG engine           │
│   @fastify/websocket · REST + WS transport       │
└──────────┬───────────────────────┬───────────────┘
           │                       │
    ┌──────▼──────┐        ┌───────▼──────┐
    │ PostgreSQL  │        │    Redis     │
    │  :5432      │        │   :6379      │
    └─────────────┘        └──────────────┘
```

---

## Prerequisites

| Tool | Minimum version |
|------|----------------|
| Node.js | 20 |
| pnpm | 9.8 |
| Docker + Docker Compose | v2 |

Install pnpm if you don't have it:
```bash
npm install -g pnpm@9.8.0
```

---

## Option A — Local Development

Fastest for active development — API and frontend both run with hot-reload.

### 1. Start infrastructure

```bash
docker compose -f docker-compose.dev.yml up -d
```

Starts only Postgres and Redis. The API and frontend run locally for hot-reload.

### 2. Install dependencies

```bash
cd apps/api && pnpm install
cd ../web  && pnpm install
```

### 3. Run migrations and seed

```bash
cd apps/api
pnpm exec knex --knexfile knexfile.ts migrate:latest
pnpm exec knex --knexfile knexfile.ts seed:run
```

Creates all tables and inserts the admin user.

### 4. Start the API

```bash
cd apps/api
pnpm dev
```

API is live at **http://localhost:3000**  
Swagger docs at **http://localhost:3000/docs**

### 5. Start the frontend

Open a second terminal:

```bash
cd apps/web
pnpm dev
```

Frontend is live at **http://localhost:5173**

### 6. Open the app

Go to **http://localhost:5173** and log in — see [Default Login](#default-login).

---

## Option B — Docker Full Stack

Runs every service in containers. Single command from the repo root.

### 1. Build and start all services

```bash
docker compose up --build -d
```

Startup order (enforced by `depends_on`):
1. `postgres` and `redis` start and pass healthchecks
2. `migrate` runs — creates tables, seeds admin user, then exits
3. `api` starts after `migrate` completes successfully
4. `web` (nginx) starts after `api` passes its healthcheck

### 2. Check status

```bash
docker compose ps
```

Expected: `postgres`, `redis`, `api`, `web` show **running/healthy**. `migrate` shows **Exited (0)**.

### 3. Open the app

| Service | URL |
|---------|-----|
| Frontend | http://localhost |
| API | http://localhost:3000 |
| Swagger docs | http://localhost:3000/docs |

Log in with the [default credentials](#default-login).

### Useful commands

```bash
# Follow logs
docker compose logs -f api
docker compose logs -f web
docker compose logs migrate          # check migration output

# Restart a service
docker compose restart api

# Stop everything (keep volumes)
docker compose down

# Full reset — stops everything and deletes the database
docker compose down -v && docker compose up --build -d
```

---

## Environment Variables

### API — `apps/api/.env`

| Variable | Value | Description |
|----------|-------|-------------|
| `PORT` | `3000` | API server port |
| `NODE_ENV` | `development` | `development` / `production` / `test` |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_NAME` | `flowforge` | Database name |
| `DB_USER` | `postgres` | Database user |
| `DB_PASSWORD` | `postgres` | Database password |
| `REDIS_HOST` | `localhost` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `REDIS_PASSWORD` | _(empty)_ | Redis auth password |
| `JWT_SECRET` | `flowforge-local-dev-secret-key-32ch` | JWT signing secret — **must be ≥ 16 chars** |
| `JWT_EXPIRES_IN` | `7d` | Token expiry |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |
| `LOG_LEVEL` | `info` | `debug` / `info` / `warn` / `error` |
| `ANTHROPIC_API_KEY` | _(empty)_ | Optional. Enables the AI failure-analysis feature — see [docs/AI_FEATURE.md](docs/AI_FEATURE.md). Without it, `/runs/:id/analyze` returns a clean "not configured" error instead of crashing. |
| `AI_MODEL` | `claude-opus-4-8` | Anthropic model used for failure diagnosis |

### Frontend — `apps/web/.env`

| Variable | Value | Description |
|----------|-------|-------------|
| `VITE_API_BASE_URL` | `/api` | API base URL — leave as `/api` for Vite proxy |
| `VITE_WS_BASE_URL` | _(empty)_ | WebSocket origin — leave blank for Vite proxy |
| `VITE_APP_TITLE` | `FlowForge` | Browser tab / sidebar title |
| `VITE_APP_ENV` | `development` | Environment label |

> **Docker note:** VITE_ variables are baked into the bundle at build time. Change them via `docker-compose.yml` → `web.build.args` and rebuild.

---

## Default Login

Seeded by `apps/api/src/models/seeds/20260515000001_dev_seed.ts`:

| Field | Value |
|-------|-------|
| Email | `admin@flowforge.dev` |
| Password | `secret123` |
| Role | `admin` |
| Tenant slug | `flowforge-dev` |

---

## Running Tests

Uses **SQLite in-memory** — no Postgres or Redis required.

```bash
cd apps/api
NODE_ENV=test JWT_SECRET=test-secret-key-at-least-16-chars pnpm test
```

Expected: **76 tests, 0 failures** (unit, integration, and one end-to-end full-workflow-run suite).

```bash
# Watch mode
NODE_ENV=test JWT_SECRET=test-secret-key-at-least-16-chars pnpm test:watch

# Type-check (API)
cd apps/api && pnpm typecheck

# Type-check (frontend)
cd apps/web && pnpm typecheck
```

---

## Project Structure

```
flowforge/
├── apps/
│   ├── api/                          # Fastify REST + WebSocket API
│   │   ├── src/
│   │   │   ├── app.ts                # App factory (buildApp)
│   │   │   ├── main.ts               # Entry point — listens on PORT
│   │   │   ├── config/               # Zod-validated env config + DB client
│   │   │   ├── engine/               # DAG execution engine + WorkflowEmitter
│   │   │   ├── modules/
│   │   │   │   ├── health/           # GET /health
│   │   │   │   └── v1/internal/
│   │   │   │       ├── auth/         # POST /api/v1/auth/signin, /me, /signout
│   │   │   │       ├── workflows/    # CRUD, versions, rollback
│   │   │   │       ├── workflow-runs/# Trigger, list, cancel, AI failure analysis
│   │   │   │       └── stats/        # GET /api/v1/stats (24h window)
│   │   │   ├── transport/
│   │   │   │   ├── http/             # REST route loader
│   │   │   │   └── ws/               # WS /api/v1/runs/:id/stream
│   │   │   ├── models/
│   │   │   │   ├── migrations/       # Knex SQL migrations (10 files)
│   │   │   │   └── seeds/            # Dev seed — admin user + tenant
│   │   │   └── pkg/                  # Plugins, jwt, llm.ts (Anthropic wrapper), rate-limit
│   │   ├── tests/                    # Unit + integration + e2e (76 total, SQLite)
│   │   ├── knexfile.ts               # Knex config (dev/test/production)
│   │   ├── Dockerfile                # Multi-stage: deps → build → migrate → production
│   │   ├── .env                      # Local dev values (do not commit to git)
│   │   └── .env.example              # Template
│   │
│   └── web/                          # React 18 + Vite frontend
│       ├── src/
│       │   ├── pages/                # Login, Dashboard, Workflows, WorkflowDetail, RunDetail
│       │   ├── components/
│       │   │   ├── dag/              # DagCanvas + StepNode (reactflow)
│       │   │   ├── run/              # RunStatusBadge + StepTimeline
│       │   │   ├── health/           # MetricCard
│       │   │   └── layout/           # Sidebar + DashboardLayout
│       │   ├── hooks/                # useWorkflows, useRuns, useRunStream, useDashboardStats
│       │   ├── store/                # Zustand: auth.store, run.store (live WS state)
│       │   ├── services/api/         # Axios client + feature modules
│       │   ├── types/                # Shared TypeScript types
│       │   └── utils/                # dagToFlow — BFS layout for reactflow
│       ├── Dockerfile                # Multi-stage: deps → build (Vite) → production (nginx)
│       ├── nginx.conf                # Proxy /api → api:3000, SPA fallback
│       ├── .env                      # Local dev values
│       └── .env.example              # Template
│
├── docker-compose.yml                # Full stack — all 5 services
├── docker-compose.dev.yml            # Dev infra only — postgres + redis
└── README.md
```

---

## Additional Documentation

- [docs/architecture.md](docs/architecture.md) — module layout, request flow, middleware order
- [docs/DATA_LAYER.md](docs/DATA_LAYER.md) — schema, log-store decision, query optimization with EXPLAIN plans
- [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md) — CI/CD pipeline and AWS production architecture
- [docs/AI_FEATURE.md](docs/AI_FEATURE.md) — AI-powered failure analysis: prompt design, token limits, malformed-output guards
- [REVIEW.md](REVIEW.md) — code review exercise (Section F)

---

## Trade-offs & What I'd Improve

**Made deliberately, given the time box:**

- **Synchronous trigger, in-process events.** `POST /workflows/:id/trigger` awaits the full run before responding, and live updates fan out via a single in-process `EventEmitter` ([`globalEmitter`](apps/api/src/engine/events/emitter.ts)). This is simple and correct for one API instance, but doesn't scale horizontally — a second instance's WebSocket clients would never see events from a run executed on the first. [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md) calls out the fix (swap in a Redis pub/sub–backed emitter) but it isn't implemented.
- **No job queue.** Triggered runs execute inline in the request handler rather than being handed to a worker queue (BullMQ/Redis-backed). Fine for the workflows in this project (steps complete in milliseconds-to-seconds); a long-running or high-throughput production workload would need runs dispatched to background workers so the HTTP request isn't held open for the run's full duration.
- **On-demand, unpersisted AI diagnosis.** The failure-analysis feature (Section G) calls the LLM fresh on every click rather than caching the result — simpler to reason about, but means re-opening a failed run's diagnosis costs another API call. See [docs/AI_FEATURE.md](docs/AI_FEATURE.md#what-id-improve-with-more-time).
- **No GraphQL endpoint.** The spec listed this as a bonus; the REST surface covers every requirement and adding a second query layer wasn't worth the time trade-off against the required sections.
- **Script step sandboxing is `vm`, not a real sandbox.** Node's `vm` module isolates the global object but not the process — it's adequate for a trusted-tenant demo, not for running arbitrary untrusted code in production. A real deployment would need `vm2`-style hardening or out-of-process execution (e.g. a gVisor/Firecracker-backed worker) before accepting user-authored scripts from untrusted tenants.

**Found and fixed during manual QA of this submission** (not scope creep — these were pre-existing defects surfaced while testing the new AI feature end-to-end in a browser, not just via unit tests):

- **App-wide error handler was never wired up.** `app.setErrorHandler`/`setNotFoundHandler` were registered *after* plugins and routes in [`app.ts`](apps/api/src/app.ts); Fastify resolves a route's error handler from the encapsulation context active when the route was *defined*, so every error response in the app was silently falling back to Fastify's default `{statusCode, error, message}` shape instead of the documented `{status, message}` envelope. Moving the two `set*Handler` calls before `registerPlugins`/`loadRoutes` fixed it app-wide; a regression test now asserts the correct envelope shape.
- **Upstream LLM errors leaked raw provider details.** An unhandled `Anthropic.APIError` (bad key, rate limit, network failure) propagated all the way to the HTTP client, including Anthropic's own response headers (`cf-ray`, `server: cloudflare`, its CSP header) and a raw error body containing Anthropic's internal request ID. Now caught and translated into one generic, logged-server-side message.

**What I'd improve with more time:**

- Add the Redis-backed emitter and a real job queue (both already designed in [docs/INFRASTRUCTURE.md](docs/INFRASTRUCTURE.md), neither implemented) so the API can run as more than one instance.
- Reconcile [docs/architecture.md](docs/architecture.md) against the actual source tree — it documents a somewhat larger surface (a few modules/middleware/tests) than what's implemented; it should be trimmed to match reality or the gaps built out.
- Persist AI diagnoses and add a "have we seen this error before" cache, per [docs/AI_FEATURE.md](docs/AI_FEATURE.md).
- Add RBAC-focused security tests (a Viewer attempting every mutating endpoint) as a dedicated suite, rather than one or two spot checks per module.
