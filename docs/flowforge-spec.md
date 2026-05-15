# FlowForge — Interview Project Specification

**Project:** Build a Real-Time Multi-Tenant Workflow Orchestration Engine
**Codename:** FlowForge
**Timeline:** 4 days
**Role:** Founding Engineer

---

## Overview

FlowForge is a platform where teams can define, execute, monitor, and collaborate on automated workflows in real time. Think of it as a simplified, self-hosted blend of Zapier's workflow engine and GitHub Actions' execution model.

Evaluation criteria: not just whether it works, but **how** it's built — architectural decisions, trade-offs, code quality, and operational thinking.

---

## Core Requirements

### A. Workflow Definition & Execution Engine
*Tests: Core Programming, Problem-Solving*

Build a backend engine that can:

- Accept workflow definitions as a **Directed Acyclic Graph (DAG)** of steps, where each step is a task with a type:
  - HTTP call
  - Script execution
  - Delay / wait
  - Conditional branch
- Parse, validate, and **topologically sort** the DAG to determine execution order
- Execute workflows respecting dependencies — **parallel where possible**, sequential where required
- Handle step failures with configurable **retry logic**:
  - Exponential backoff
  - Max retries
  - Global workflow timeout

---

### B. Multi-Tenant API Layer
*Tests: Networking & Protocols, Security*

Expose a **RESTful API** (bonus: also offer a GraphQL endpoint) that supports:

- Full **CRUD** for workflows, with **versioning** (users can roll back to previous definitions)
- Workflow triggering:
  - Manual
  - Scheduled via cron expression
  - Webhook-triggered
- **Pagination, filtering, and rate limiting** on all list endpoints
- **Multi-tenant isolation** — each tenant's data is strictly separated
- **Authentication via JWT** with role-based access control:
  - Admin
  - Editor
  - Viewer
- All inputs must be **validated and sanitized** against injection and malformed payloads

---

### C. Real-Time Monitoring Dashboard
*Tests: System Design, Performance & Reliability*

Build a frontend dashboard that:

- Shows **live workflow execution status** using WebSocket or SSE — steps light up as they start, succeed, or fail in real time
- Displays a **visual DAG rendering** of any workflow definition
- Provides a **run history view** with logs, duration, and outcome per step
- Includes a **global health panel** showing:
  - Active runs
  - Success/failure rates
  - Average execution time over the last 24 hours
- Implements **client-side caching** and **optimistic UI updates** where appropriate

---

### D. Data Layer
*Tests: Databases & Data Management*

Design and implement:

- A **relational schema** for:
  - Tenants
  - Users
  - Workflow definitions (with version history)
  - Run records
- A **separate store or strategy** for high-volume execution logs — justify the choice (relational, document store, append-only log, etc.)
- At least one **non-trivial query optimization** — demonstrate with an `EXPLAIN` plan and reasoning
- A **data migration strategy** — include at least one migration script that alters the schema safely

---

### E. Infrastructure & Deployment
*Tests: DevOps, Infrastructure & Cloud*

Provide:

- A **Dockerfile** (multi-stage build) for the backend
- A **docker-compose.yml** that spins up the entire stack locally:
  - API
  - Database
  - Frontend
  - Message broker (if used)
- A **CI pipeline configuration** (GitHub Actions, GitLab CI, or equivalent) that:
  - Runs linting
  - Runs tests
  - Builds
  - Produces a deployable artifact
- A brief **infrastructure design document**: if deploying to production on AWS/GCP, draw the architecture and explain choices:
  - Load balancing
  - Auto-scaling
  - Managed services

---

### F. Code Quality & Engineering Practices
*Tests: Software Engineering Practices*

The submission must demonstrate:

- A **clean Git history** with meaningful, atomic commits and at least one feature branch with a self-authored pull request (with description)
- **Tests:**
  - Unit tests for the DAG parser and execution engine
  - Integration tests for the API
  - At least one end-to-end test for a full workflow run
- A **code review exercise**: a file called `REVIEW.md` where a deliberately flawed code snippet is reviewed as if it were a teammate's PR
- A **`README.md`** with:
  - Setup instructions
  - Architecture overview
  - Trade-offs made and what would be improved with more time

---

### G. AI-Powered Enhancement
*Tests: Emerging & Specialized Knowledge*

Add one AI-powered feature (choose one or propose your own):

| Option | Description |
|---|---|
| **Natural Language Workflow Builder** | User describes a workflow in plain English; system generates a valid DAG definition using an LLM API |
| **Intelligent Failure Analysis** | When a workflow fails, send error context to an LLM and surface a suggested fix or diagnosis to the user |
| **Smart Scheduling** | Use historical run data to suggest optimal scheduling windows that avoid peak load |

**Required documentation for whichever option is chosen:**
- Prompt engineering approach
- How token limits are handled
- How malformed LLM output is guarded against

---

## Deliverables Summary

| File / Artifact | Section |
|---|---|
| Backend source code | A, B |
| Frontend source code | C |
| Database schema + migrations | D |
| `Dockerfile` + `docker-compose.yml` | E |
| CI pipeline config | E |
| Infrastructure design document | E |
| `REVIEW.md` | F |
| `README.md` | F |
| Test suite (unit + integration + e2e) | F |
| AI feature implementation + docs | G |
