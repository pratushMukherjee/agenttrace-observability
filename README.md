# AgentTrace

Internal observability + eval platform for LLM agents. Ingest traces, review a waterfall view, run LLM-as-judge evals, compare variants, and approve/reject agent proposals from a human-in-the-loop queue.

## Overview

Agents are black boxes in production: emergent multi-step behavior, non-determinism, silent regressions after prompt changes. AgentTrace addresses this with:

- OTel-like **trace ingestion** (agent, LLM, tool, http spans) and a waterfall viewer.
- **LLM-as-judge evals** with pluggable criteria and threshold-based pass/fail.
- **Variant A/B comparison** with uplift and a simple z-score confidence signal.
- **Human-in-the-loop intervention queue** so operators can approve/reject agent-proposed actions before they hit the real world.
- A demo **matchmaker agent** (college dating) that emits realistic traces so the dashboards have something interesting to show.

## Features

- REST API for ingesting spans and reading runs, evals, experiments, and interventions.
- In-process queue with `publish`/`consume`/`ack`/`nack` and configurable redelivery — interface-compatible with amqplib so you can swap in real RabbitMQ.
- Deterministic mock LLM so tests and seeds are reproducible without an API key.
- Next.js 14 dashboard with Tailwind, Recharts-ready SVG waterfalls, and accessible controls.

## Architecture

```
  +-----------------+        +----------------------+        +-----------------+
  | Matchmaker demo |  -->   |  NestJS API backend  |  <-->  |  MongoDB        |
  | (emits spans)   |        |  traces / evals /    |        |  (in-mem or     |
  +-----------------+        |  experiments /       |        |   real)         |
                             |  interventions       |        +-----------------+
  +-----------------+        |                      |        +-----------------+
  | Next.js UI      |  <-->  |  Queue (RabbitMQ-    |  --->  |  Redis cache    |
  | dashboards      |        |  compat, in-process) |        |  (ioredis or    |
  +-----------------+        |                      |        |   mock)         |
                             |  LLM service         |        +-----------------+
                             |  (Claude or mock)    |
                             +----------------------+
```

## API reference

| Method | Path                                | Body / Query                                   | Description                           |
| ------ | ----------------------------------- | ---------------------------------------------- | ------------------------------------- |
| POST   | `/v1/traces`                        | `{ spans[], events[] }`                        | Ingest spans and run events           |
| GET    | `/v1/traces`                        | `?agentName&variant&limit`                     | List runs                             |
| GET    | `/v1/traces/:runId`                 | —                                              | Fetch full run with span tree         |
| POST   | `/v1/evals/run`                     | `{ suiteId, runId }`                           | Run a suite against one run           |
| POST   | `/v1/evals/suites`                  | `EvalSuite`                                    | Upsert suite                          |
| GET    | `/v1/evals/suites`                  | —                                              | List suites                           |
| GET    | `/v1/evals`                         | `?suiteId&runId&limit`                         | List eval results                     |
| GET    | `/v1/experiments`                   | —                                              | List experiments                      |
| POST   | `/v1/experiments`                   | `Experiment`                                   | Upsert experiment                     |
| GET    | `/v1/experiments/:id`               | —                                              | Get one                               |
| GET    | `/v1/experiments/:id/compare`       | —                                              | Compare variants, return uplift/z     |
| POST   | `/v1/interventions`                 | `{ runId, action, proposal, timeoutMs? }`      | Request approval; returns id          |
| POST   | `/v1/interventions/:id/approve`     | `{ decidedBy }`                                | Approve                               |
| POST   | `/v1/interventions/:id/reject`      | `{ decidedBy }`                                | Reject                                |
| GET    | `/v1/interventions`                 | `?status&limit`                                | List                                  |
| GET    | `/v1/interventions/:id`             | —                                              | Get one                               |

## Tech stack

- **Backend**: NestJS 10, TypeScript, Mongoose 8, in-process RabbitMQ-compat queue, ioredis/ioredis-mock, `@anthropic-ai/sdk`.
- **Frontend**: Next.js 14 (App Router), React 18, Tailwind CSS, Recharts.
- **Data**: MongoDB via `mongodb-memory-server` by default; set `MONGODB_URI` to point at a real cluster.
- **Tests**: Jest + `@nestjs/testing` on the backend; Vitest + `@testing-library/react` on the frontend.

## Running locally

Backend:

```bash
cd backend
npm install
npm run test        # all specs green
npm run build       # tsc
npm run seed        # populates in-memory Mongo with 20 traces + 2 experiments + 2 pending interventions
npm run start:dev   # starts Nest API on :4000
```

Frontend:

```bash
cd frontend
npm install
npx tsc --noEmit    # typecheck
npm test -- --run   # vitest
npm run build       # next build
npm run dev         # dashboard on :3000
```

Environment flags:

- `ANTHROPIC_API_KEY` — if set and `AGENTTRACE_USE_MOCK_LLM` is not `1`, uses Claude.
- `AGENTTRACE_USE_MOCK_LLM=1` — force mock LLM (default in tests).
- `MONGODB_URI` — real Mongo instead of in-memory.
- `REDIS_URL` + `AGENTTRACE_USE_REAL_REDIS=1` — real Redis instead of `ioredis-mock`.
- `AGENTTRACE_LOG_LEVEL` — `debug|info|warn|error` (default `info`, `error` in tests).

## Tests

```bash
cd backend && npm test        # 6 suites, 9 tests
cd frontend && npm test -- --run  # 3 suites, 5 tests
```

## Screenshots

_(placeholder — run `npm run dev` in the frontend to see the dashboard)_
