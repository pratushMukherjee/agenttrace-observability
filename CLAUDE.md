# AgentTrace — agent notes

AgentTrace is an observability + eval platform for LLM agents. Two apps:

- `backend/` — NestJS API, Mongoose schemas, in-process queue, mock/real LLM, seed script, Jest specs.
- `frontend/` — Next.js 14 dashboard, Tailwind, Vitest specs.

## Run commands

From the root:

```bash
# backend
cd backend && npm install && npm test && npm run build && npm run seed

# frontend
cd frontend && npm install && npx tsc --noEmit && npm test -- --run && npm run build
```

The backend defaults to `mongodb-memory-server`, `ioredis-mock`, and `MockLLMService` — no external services required. All tests run offline.

## Module layout

- `src/common/types.ts` — canonical domain types shared across modules.
- `src/common/logger.ts` — JSON structured logger (quiet in tests).
- `src/db/mongo.module.ts` — connects to `MONGODB_URI` or spins up an in-memory server.
- `src/db/redis.module.ts` — `ioredis` or `ioredis-mock` depending on env.
- `src/queue/` — `RabbitMQCompatQueue` implements `QueueClient` (amqplib-shaped).
- `src/llm/` — `LLM_SERVICE` provider chooses between `ClaudeService` and `MockLLMService`.
- `src/traces/` — `POST /v1/traces`, tree assembly, run.completed publication.
- `src/evals/` — suites, criteria, LLM-as-judge orchestration, threshold logic.
- `src/experiments/` — per-variant aggregation, uplift %, z-score confidence.
- `src/interventions/` — promise-based approval gating with timeout semantics.
- `src/agent-demo/matchmaker.agent.ts` — deterministic demo that emits realistic traces.
- `seed/seed.ts` — bootstraps the full app and writes a demo dataset.

## Adding a new eval criterion

1. Extend the suite payload:

   ```ts
   await evals.upsertSuite({
     id: 'suite-matchmaker-v2',
     name: 'Matchmaker quality v2',
     targetAgent: 'matchmaker',
     criteria: [
       { name: 'tone', prompt: 'Is the message warm and on-brand?', threshold: 0.6 },
       // ...
     ],
   });
   ```

2. Run it on any `runId`:

   ```ts
   await evals.runEval('suite-matchmaker-v2', runId);
   ```

3. The mock judge is deterministic; prefer it in tests so thresholds are stable.

## Adding a new experiment variant

1. Extend the agent's variant routing. For the matchmaker, `runMatchmaker(runId, 'v3', ...)` — add `'v3'` to the union and tune any variant-biased behavior.
2. Update experiment document:

   ```ts
   await experiments.upsert({
     id: 'exp-mm-v3',
     name: 'matchmaker v1 vs v3',
     variants: ['v1', 'v3'],
     metricKey: 'avgEvalScore',
     outcomes: [
       { variant: 'v1', runIds: [], metrics: { avgEvalScore: 0, avgLatencyMs: 0, customMetric: 0, sampleSize: 0 } },
       { variant: 'v3', runIds: [], metrics: { avgEvalScore: 0, avgLatencyMs: 0, customMetric: 0, sampleSize: 0 } },
     ],
   });
   ```

3. `experiments.compare(id)` aggregates eval scores, latency, and a custom metric for each variant.

## Logging conventions

- JSON-per-line with `{ts, level, scope, message, ...extra}`.
- `AGENTTRACE_LOG_LEVEL=debug` during development; tests use `error` by default.
- Prefer `createLogger('scope')` at module top.
- Never log raw prompts or proposal contents at `info` in production.
