# FlowForge — Infrastructure & Deployment

## CI/CD Pipeline

GitHub Actions (`.github/workflows/ci.yml`) runs on every push and pull request to `master`.

```
Push / PR to master
        │
        ├──▶ api-ci (ubuntu-latest)          ├──▶ web-ci (ubuntu-latest)
        │     pnpm install                    │     pnpm install
        │     pnpm lint                       │     pnpm typecheck
        │     pnpm typecheck                  │     pnpm build
        │     pnpm test (65 tests, SQLite)    │     upload dist/ artifact
        │     pnpm build                      │
        │     upload dist/ artifact           │
        │                                     │
        └─────────────┬───────────────────────┘
                      │ (both jobs pass + push to master only)
                      ▼
              docker-build (ubuntu-latest)
                Build API image → ghcr.io/<repo>/api:latest + sha-<sha>
                Build Web image → ghcr.io/<repo>/web:latest + sha-<sha>
                Push to GitHub Container Registry (GHCR)
```

**Deliverable artifacts per run:**
- `api-dist` — compiled `dist/` folder (Node.js, ready to run with `node dist/main.js`)
- `web-dist` — Vite bundle (static files, ready for any CDN or nginx)
- Docker images in GHCR (used for production deployment)

---

## Production Architecture (AWS)

```
                         ┌──────────────────────────────┐
  Developers             │       GitHub Actions CI       │
  git push ──────────────▶  lint → test → build → push  │
                         │  images to GHCR               │
                         └──────────────┬───────────────┘
                                        │ aws ecs update-service
                                        ▼
┌───────────────────────────────────────────────────────────────────────┐
│  AWS                                                                  │
│                                                                       │
│  ┌─────────────────┐         ┌──────────────────────────────────┐    │
│  │   Route 53 DNS  │         │         CloudFront CDN            │    │
│  │  flowforge.app  │────────▶│  - Serves frontend static assets  │    │
│  └─────────────────┘         │  - Origin: S3 bucket (web dist)   │    │
│                              │  - /api/* → ALB origin group       │    │
│                              └────────────────┬─────────────────┘    │
│                                               │ /api/*                │
│                              ┌────────────────▼─────────────────┐    │
│                              │   Application Load Balancer (ALB) │    │
│                              │   - HTTPS termination (ACM cert)  │    │
│                              │   - Multi-AZ (us-east-1a/b/c)    │    │
│                              │   - WebSocket pass-through        │    │
│                              └──────────┬────────────────────────┘    │
│                                         │                             │
│                              ┌──────────▼────────────────────────┐   │
│                              │   ECS Fargate — flowforge-api      │   │
│                              │                                    │   │
│                              │  ┌─────────┐    ┌─────────┐       │   │
│                              │  │ task 1  │    │ task 2  │  ...  │   │
│                              │  │ 0.5 vCPU│    │ 0.5 vCPU│       │   │
│                              │  │ 1 GB    │    │ 1 GB    │       │   │
│                              │  └────┬────┘    └────┬────┘       │   │
│                              │       └───────┬───────┘            │   │
│                              └───────────────│────────────────────┘   │
│                                              │                        │
│                    ┌─────────────────────────┼──────────────────┐    │
│                    │                         │                  │    │
│         ┌──────────▼──────────┐   ┌──────────▼──────┐  ┌───────▼──┐ │
│         │  Amazon RDS         │   │  ElastiCache     │  │  Secrets │ │
│         │  PostgreSQL 16      │   │  Redis 7         │  │  Manager │ │
│         │  db.t3.medium       │   │  cache.t3.micro  │  │          │ │
│         │  Multi-AZ           │   │  Single-node     │  │ JWT_SECRET│ │
│         │  Automated backups  │   │                  │  │ DB_PASS  │ │
│         └─────────────────────┘   └──────────────────┘  └──────────┘ │
│                                                                       │
└───────────────────────────────────────────────────────────────────────┘
```

---

## Component Choices

### Frontend — CloudFront + S3
The Vite build produces static files (HTML, JS, CSS). Serving them from S3 + CloudFront is:
- **Cheaper** than keeping a web server running 24/7
- **Faster** via CloudFront edge caching (global PoPs)
- **Zero ops** — no nginx container to maintain in production

CloudFront forwards `/api/*` requests to the ALB, so the browser uses one domain for everything.

### API — ECS Fargate
Fargate runs containers without managing EC2 instances:
- **No patching** — AWS manages the host OS
- **Per-second billing** — pay only for running tasks
- **Rolling deploys** — `aws ecs update-service --force-new-deployment` drains old tasks before stopping them

The Docker image built in CI (`ghcr.io/<repo>/api:sha-<sha>`) is pulled directly by ECS.

### Database — Amazon RDS PostgreSQL (Multi-AZ)
- **Multi-AZ**: synchronous standby in a second AZ — automatic failover in ~60 seconds
- **SSL**: RDS provides SSL by default; the production `knexfile.ts` already uses `ssl: { rejectUnauthorized: false }` which handles RDS self-signed certs
- **Automated backups**: 7-day retention window, point-in-time recovery

### Cache — ElastiCache Redis
- Stores rate-limit counters (`@fastify/rate-limit` uses Redis when available)
- At multi-instance scale: Redis pub/sub replaces the in-process `globalEmitter` for WebSocket fan-out across tasks (code change: swap `globalEmitter` for a `RedisEmitter` in `src/engine/events/emitter.ts`)

### Load Balancer — ALB
- **WebSocket support**: ALB supports WebSocket natively (`Upgrade: websocket` header is passed through)
- **HTTPS**: ACM certificate, auto-renewed
- **Sticky sessions**: not needed — each WebSocket connection goes to one task and stays there; the task's `globalEmitter` handles events for that run

### Secrets — AWS Secrets Manager
`JWT_SECRET` and `DB_PASSWORD` are stored in Secrets Manager and injected as environment variables into ECS task definitions via `valueFrom`. They never appear in source code or CI logs.

---

## Auto-Scaling

ECS Service Auto Scaling with **Target Tracking**:

| Metric | Target | Min tasks | Max tasks |
|--------|--------|-----------|-----------|
| CPU utilisation | 70% | 2 | 10 |
| Request count / task | 1000 req/min | 2 | 10 |

Scale-out: new task starts in ~30 seconds (image already cached on the Fargate host).  
Scale-in: a 5-minute cooldown prevents oscillation.

Minimum 2 tasks ensures zero-downtime during rolling deploys — one task is always serving while the other is being replaced.

---

## Deployment Flow (CD)

```bash
# Triggered automatically by the docker-build CI job on master push:

# 1. CI pushes new image to GHCR
#    ghcr.io/<repo>/api:sha-abc1234

# 2. Update ECS task definition to use new image tag
aws ecs register-task-definition \
  --family flowforge-api \
  --container-definitions '[{"image":"ghcr.io/<repo>/api:sha-abc1234",...}]'

# 3. Trigger rolling deploy (zero-downtime)
aws ecs update-service \
  --cluster flowforge-prod \
  --service flowforge-api \
  --task-definition flowforge-api \
  --force-new-deployment
```

ECS drains connections on old tasks before terminating them (deregistration delay: 30 seconds).

---

## Estimated Cost (small scale)

| Component | Spec | Est. monthly |
|-----------|------|-------------|
| ECS Fargate (2 tasks) | 0.5 vCPU, 1 GB, 24/7 | ~$30 |
| RDS PostgreSQL | db.t3.medium, Multi-AZ | ~$55 |
| ElastiCache Redis | cache.t3.micro | ~$15 |
| ALB | 1 LCU avg | ~$20 |
| CloudFront + S3 | 10 GB transfer/mo | ~$5 |
| **Total** | | **~$125/month** |

Scale-to-zero is not possible with RDS Multi-AZ; use RDS Proxy + Aurora Serverless v2 to reduce idle cost below ~$30/month for low-traffic periods.
