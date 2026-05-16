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

Expected: **65 tests, 0 failures**.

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
│   │   │   │       ├── workflow-runs/# Trigger, list, cancel
│   │   │   │       └── stats/        # GET /api/v1/stats (24h window)
│   │   │   ├── transport/
│   │   │   │   ├── http/             # REST route loader
│   │   │   │   └── ws/               # WS /api/v1/runs/:id/stream
│   │   │   ├── models/
│   │   │   │   ├── migrations/       # Knex SQL migrations (8 files)
│   │   │   │   └── seeds/            # Dev seed — admin user + tenant
│   │   │   └── pkg/                  # Plugins: cors, websocket, swagger, rate-limit
│   │   ├── tests/                    # Integration tests (65 total, SQLite)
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
