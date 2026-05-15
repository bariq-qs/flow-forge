# Architecture

## Project Structure

```
flowforge/
├── apps/
│   ├── api/                          # Backend — Node.js + Fastify + TypeScript
│   └── web/                          # Frontend — React.js + TypeScript + Vite
│
├── docker/
│   ├── Dockerfile.api                # Multi-stage production build (API)
│   ├── Dockerfile.web                # Multi-stage production build (Web)
│   └── Dockerfile.api.dev            # Dev image with nodemon
│
├── docker-compose.yml                # Full local stack (API, Web, DB, Redis, broker)
├── docker-compose.dev.yml            # Dev override with hot reload
├── .github/
│   └── workflows/
│       └── ci.yml                    # Lint → Test → Build → Artifact
└── docs/                             # This documentation
```

---

## Backend — apps/api/

```
apps/api/
├── src/
│   ├── main.ts                       # Entry point — starts Fastify, global error handler, graceful shutdown
│   ├── app.ts                        # Builds Fastify instance, registers plugins, loads routes
│   ├── knexfile.ts                   # Knex config (dev / test / production environments)
│   │
│   ├── cmd/                          # One-off CLI scripts (run with ts-node)
│   │   ├── create-admin.ts           # Seed an initial admin user for a tenant
│   │   └── ping-db.ts                # Check PostgreSQL + Redis connectivity
│   │
│   ├── config/
│   │   ├── index.ts                  # Reads all env vars via Zod; exports typed AppConfig object
│   │   └── database.ts               # Knex singleton imported by all repositories
│   │
│   ├── interface/                    # Shared TypeScript types
│   │   ├── request.interface.ts      # Filter, pagination, query-param types
│   │   ├── response.interface.ts     # Standard API response and DTO types
│   │   ├── entity.interface.ts       # DB entity types (mirrors table columns)
│   │   ├── workflow.interface.ts     # DAG node, edge, step type definitions
│   │   └── constant.interface.ts    # Enum and constant types (roles, step types, run status)
│   │
│   ├── lang/
│   │   └── locale/
│   │       ├── id.json               # Indonesian translations
│   │       └── en.json               # English translations
│   │
│   ├── middleware/                   # Fastify onRequest / preHandler hooks
│   │   ├── audit-log.ts              # Records request start time and metadata
│   │   ├── rbac.ts                   # Role-Based Access Control (Admin / Editor / Viewer)
│   │   ├── token.ts                  # JWT Bearer token verification
│   │   ├── rate-limit.ts             # Per-route IP-based rate limiting
│   │   ├── tenant.ts                 # Resolves tenant from JWT claim; injects into request context
│   │   ├── ssrf.ts                   # Blocks outbound HTTP steps targeting internal IPs
│   │   └── validation.ts             # Validates query params and headers
│   │
│   ├── models/
│   │   ├── migrations/               # Knex migration files (YYYYMMDDHHMMSS_*.ts)
│   │   └── seeds/                    # Initial reference data (roles, permissions, step types)
│   │
│   ├── modules/                      # Feature modules (one folder per domain)
│   │   ├── health/                   # GET /health — liveness probe (no auth)
│   │   └── v1/
│   │       ├── public/               # Unauthenticated routes
│   │       │   └── webhooks/         # POST /webhooks/:token — inbound trigger
│   │       └── internal/             # Protected routes (JWT + RBAC required)
│   │           ├── auth/             # Sign in, sign out, refresh, me
│   │           ├── tenants/          # Tenant management (Admin only)
│   │           ├── users/            # User CRUD per tenant
│   │           ├── workflows/        # Workflow definition CRUD + versioning
│   │           ├── workflow-runs/    # Trigger, list, get, cancel runs
│   │           ├── steps/            # Step execution logs per run
│   │           ├── schedules/        # Cron schedule management
│   │           └── audit-logs/       # Audit log viewer
│   │
│   ├── engine/                       # Workflow execution core
│   │   ├── dag/
│   │   │   ├── parser.ts             # Parse and validate raw DAG input
│   │   │   ├── validator.ts          # Check for cycles, missing deps, invalid step types
│   │   │   └── sorter.ts             # Kahn's algorithm topological sort
│   │   ├── executor/
│   │   │   ├── index.ts              # Orchestrates parallel/sequential step execution
│   │   │   ├── runner.ts             # Runs a single step; emits events
│   │   │   └── retry.ts              # Exponential backoff retry wrapper
│   │   ├── steps/
│   │   │   ├── http.step.ts          # Executes HTTP call steps
│   │   │   ├── script.step.ts        # Executes sandboxed script steps
│   │   │   ├── delay.step.ts         # Implements delay/wait steps
│   │   │   └── condition.step.ts     # Evaluates conditional branch steps
│   │   └── events/
│   │       └── emitter.ts            # EventEmitter that feeds SSE/WebSocket broadcasts
│   │
│   ├── pkg/                          # Shared utilities
│   │   ├── app.ts                    # Fastify server config, hooks, graceful shutdown
│   │   ├── auth.ts                   # Token generation, login attempt tracking
│   │   ├── constant.ts               # HTTP status codes, role IDs, step types, run statuses
│   │   ├── cors.ts                   # CORS config from env vars
│   │   ├── custom.ts                 # Misc helpers (safe JSON parse, deep merge)
│   │   ├── date.ts                   # Date formatting wrappers (Dayjs)
│   │   ├── i18n.ts                   # Initializes i18n, exports __() translation helper
│   │   ├── jwt.ts                    # Sign and decode JWT; extract payload from request
│   │   ├── knex.ts                   # Knex helpers: paginate, filter, tenant scope
│   │   ├── logger.ts                 # Winston logger with daily-rotate transport
│   │   ├── plugins.ts                # Registers all Fastify plugins in correct order
│   │   ├── redact.ts                 # Strips sensitive fields before logging
│   │   ├── redis.ts                  # Redis client (rate limiting, run state cache)
│   │   ├── request.ts                # Extracts IP, User-Agent, pagination params
│   │   ├── response.ts               # Builds standard JSON response envelopes
│   │   ├── scheduler.ts              # node-cron manager for scheduled workflows
│   │   ├── ssrf.ts                   # Validates outbound HTTP targets
│   │   ├── swagger.ts                # OpenAPI 3.x config
│   │   ├── websocket.ts              # WebSocket server setup and room management
│   │   └── zod.ts                    # Zod helpers: parseEnv(), zodToJsonSchema()
│   │
│   └── transport/
│       └── http/index.ts             # Dynamic route loader — scans for *.route.ts files
│
├── tests/
│   ├── unit/
│   │   ├── engine/                   # DAG parser, validator, sorter, retry logic
│   │   └── pkg/                      # Utility function tests
│   ├── integration/
│   │   ├── workflows.test.ts         # Full HTTP cycle — workflow CRUD + trigger
│   │   ├── auth.test.ts              # Login, token refresh, RBAC enforcement
│   │   └── runs.test.ts              # Trigger run, poll status, assert step outcomes
│   ├── e2e/
│   │   └── full-workflow-run.test.ts # Spin up stack; define workflow; trigger; assert final state
│   └── helper/
│       ├── fixtures.ts               # Shared test data factories
│       └── db.ts                     # Test DB setup / teardown helpers
│
├── package.json
├── tsconfig.json
└── .env.example
```

---

## Frontend — apps/web/

```
apps/web/
├── src/
│   ├── main.tsx                      # React entry point — mounts App to DOM
│   ├── App.tsx                       # Router setup, global providers
│   │
│   ├── config/
│   │   └── index.ts                  # Reads import.meta.env vars; exports typed config
│   │
│   ├── types/                        # Shared TypeScript types
│   │   ├── workflow.types.ts         # DAG, Step, Edge types
│   │   ├── run.types.ts              # WorkflowRun, StepRun, RunStatus types
│   │   ├── auth.types.ts             # User, Tenant, Role types
│   │   └── api.types.ts              # API response envelope, pagination types
│   │
│   ├── api/                          # API client layer
│   │   ├── client.ts                 # Axios instance with JWT interceptor + refresh
│   │   ├── workflows.api.ts          # Workflow CRUD calls
│   │   ├── runs.api.ts               # Trigger, list, get runs
│   │   ├── auth.api.ts               # Login, logout, me
│   │   └── health.api.ts             # Health check
│   │
│   ├── hooks/                        # Custom React hooks
│   │   ├── useWorkflows.ts           # React Query hook — workflow list + mutations
│   │   ├── useWorkflowRun.ts         # React Query hook — run detail, polling
│   │   ├── useRunStream.ts           # WebSocket / SSE hook — live step status events
│   │   ├── useAuth.ts                # Auth state, login, logout
│   │   └── useTenant.ts              # Active tenant context
│   │
│   ├── store/                        # Global state (Zustand)
│   │   ├── auth.store.ts             # JWT token, user profile, tenant
│   │   └── run.store.ts              # Optimistic run state for live updates
│   │
│   ├── pages/                        # Route-level page components
│   │   ├── LoginPage.tsx
│   │   ├── DashboardPage.tsx         # Health panel — active runs, rates, avg duration
│   │   ├── WorkflowsPage.tsx         # Workflow list with pagination + filters
│   │   ├── WorkflowDetailPage.tsx    # DAG viewer + version history
│   │   ├── WorkflowEditorPage.tsx    # Create / edit workflow definition
│   │   ├── RunDetailPage.tsx         # Live step status + logs for a single run
│   │   └── RunHistoryPage.tsx        # Run history list with outcome + duration
│   │
│   ├── components/                   # Reusable UI components
│   │   ├── layout/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Header.tsx
│   │   │   └── PageWrapper.tsx
│   │   ├── dag/
│   │   │   ├── DagCanvas.tsx         # React Flow canvas — renders DAG visually
│   │   │   ├── StepNode.tsx          # Individual step node with status indicator
│   │   │   └── EdgeLabel.tsx         # Condition labels on edges
│   │   ├── run/
│   │   │   ├── RunStatusBadge.tsx    # Color-coded status pill
│   │   │   ├── StepTimeline.tsx      # Ordered step log timeline
│   │   │   └── LiveStepIndicator.tsx # Pulsing indicator for in-progress steps
│   │   ├── health/
│   │   │   ├── MetricCard.tsx        # Single KPI card (active runs, success rate, etc.)
│   │   │   └── ExecutionChart.tsx    # 24h execution time chart (Recharts)
│   │   └── common/
│   │       ├── DataTable.tsx         # Paginated, filterable table
│   │       ├── ConfirmDialog.tsx
│   │       └── EmptyState.tsx
│   │
│   ├── utils/
│   │   ├── dag.utils.ts              # DAG layout helpers (auto-position nodes)
│   │   ├── date.utils.ts             # Format durations, relative timestamps
│   │   └── error.utils.ts            # Extract readable messages from API errors
│   │
│   └── assets/
│
├── public/
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.ts
└── package.json
```

---

## Layered Module Pattern (Backend)

Every feature module under `modules/v1/internal/<feature>/` follows the same file convention:

```
<feature>.route.ts       — Fastify route definitions (method, URL, schema, middleware chain)
<feature>.handler.ts     — Request handlers: read request, call repository, return response
<feature>.repository.ts  — Business logic and Knex queries
<feature>.validation.ts  — Zod schemas for body / query / params
<feature>.schema.ts      — OpenAPI/Swagger JSON schema and route constants
<feature>.interface.ts   — TypeScript types local to this module
```

### Request Flow

```
HTTP Request
     │
     ▼
┌──────────────┐
│ Route Layer   │  *.route.ts  — URL, method, schema, middleware chain
└──────┬───────┘
       │
       ▼
┌───────────────┐
│ Handler Layer  │  *.handler.ts — reads request, calls repository, formats response
└──────┬────────┘
       │
       ▼
┌──────────────────┐
│ Repository Layer  │  *.repository.ts — business logic, Knex queries, tenant-scoped data
└──────┬───────────┘
       │
       ▼
┌─────────────┐
│  Knex + pg  │  — PostgreSQL
└─────────────┘
```

### Workflow Execution Flow

```
Trigger (API / Cron / Webhook)
     │
     ▼
┌───────────────┐
│  DAG Parser   │  parser.ts — parse raw definition into nodes + edges
└──────┬────────┘
       │
       ▼
┌─────────────────┐
│  DAG Validator  │  validator.ts — check cycles, unknown step types, missing deps
└──────┬──────────┘
       │
       ▼
┌────────────────┐
│  Topo Sorter   │  sorter.ts — Kahn's algorithm → execution layers
└──────┬─────────┘
       │
       ▼
┌──────────────────┐
│  Step Executor   │  executor/index.ts — runs layers; parallel within a layer
│                  │  ├─ http.step.ts
│                  │  ├─ script.step.ts
│                  │  ├─ delay.step.ts
│                  │  └─ condition.step.ts
└──────┬───────────┘
       │ emits events
       ▼
┌──────────────────┐
│  Event Emitter   │  emitter.ts — broadcasts step status to WebSocket rooms
└──────────────────┘
       │
       ▼
┌──────────────────┐
│  Frontend (SSE)  │  useRunStream.ts — live DAG node updates in DagCanvas
└──────────────────┘
```

---

## Route Namespaces

| Namespace | Auth Required | Description |
|---|---|---|
| `GET /health` | No | Liveness / readiness probe |
| `POST /api/v1/public/webhooks/:token` | No | Inbound webhook trigger |
| `/api/v1/internal/*` | JWT + RBAC | All authenticated operations |

---

## Middleware Execution Order

```
onRequest:
  1. auditLogMiddleware        — record request start time, IP, User-Agent
  2. ssrfMiddleware            — reject requests with internal/private Host headers
  3. tenantMiddleware          — resolve and inject tenant from JWT claim
  4. validationMiddleware      — validate Accept-Language, query limits

preValidation (per-route):
  5. rateLimitMiddleware       — enforce per-route IP-based rate limit

preHandler (per-route):
  6. verifyToken               — validate JWT Bearer token
  7. checkPermission(menu)     — RBAC: verify role has permission for this resource

onResponse:
  8. auditLogResponseMiddleware — log response status, duration, sanitized body
```

---

## Database Schema (Overview)

| Table | Description |
|---|---|
| `tenants` | Tenant registry |
| `users` | Users scoped to a tenant |
| `roles` | Admin / Editor / Viewer |
| `user_roles` | Many-to-many user ↔ role |
| `workflows` | Workflow definitions (active version pointer) |
| `workflow_versions` | Immutable versioned DAG snapshots (JSON) |
| `workflow_runs` | One record per execution (status, timing) |
| `step_runs` | One record per step per run (status, logs, duration) |
| `schedules` | Cron expressions linked to a workflow |
| `webhook_triggers` | Token-mapped webhook endpoints |
| `audit_logs` | Request audit trail |

**Execution logs** (`step_runs.output`) are stored as JSONB in PostgreSQL. If log volume grows, an append-only store (e.g. ClickHouse or an S3-backed log bucket) can replace the JSONB column — the repository interface isolates this choice.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend runtime | Node.js 20 LTS |
| Backend framework | Fastify 4 |
| Language | TypeScript 5 |
| ORM / Query builder | Knex.js |
| Database | PostgreSQL 16 |
| Cache / rate limit | Redis 7 |
| Real-time | WebSocket (ws) + SSE |
| Job scheduling | node-cron |
| Auth | JWT (jsonwebtoken) + Argon2 |
| Validation | Zod |
| Logging | Winston + daily-rotate-file |
| Frontend framework | React 18 |
| Frontend build | Vite |
| UI library | Tailwind CSS + shadcn/ui |
| DAG visualization | React Flow |
| Charts | Recharts |
| State management | Zustand |
| Data fetching | React Query (TanStack Query) |
| HTTP client | Axios |
| Testing (API) | Vitest + Supertest |
| Testing (Web) | Vitest + React Testing Library |
| Containerization | Docker + Docker Compose |
| CI | GitHub Actions |
