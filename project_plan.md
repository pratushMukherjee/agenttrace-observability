# AgentTrace — project plan

AgentTrace is an internal observability + eval platform for LLM agents. The demo path is a matchmaker agent that emits realistic traces; the platform ingests them, runs evals, compares variants, and hands off sensitive actions to a human-in-the-loop queue.

## Phases

### Phase 1 — core plumbing (done)

- NestJS backend scaffolded with strict TypeScript and DI.
- Mongoose schemas for spans, events, eval suites/results, experiments, interventions.
- `mongodb-memory-server` default so the whole thing runs locally without Docker.
- Structured JSON logger with `AGENTTRACE_LOG_LEVEL` control.

### Phase 2 — trace ingestion + assembly (done)

- `POST /v1/traces` accepts unordered spans and events.
- Incremental run assembly with bounded allocations.
- Tree building validated by spec tests (unordered input, grandchild placement).
- `run.completed` emitted when the root agent span closes.

### Phase 3 — evals + LLM-as-judge (done)

- `ClaudeService` wrapper for real Anthropic calls.
- `MockLLMService` with deterministic seeded scoring (hash of runId+variant+criterion).
- Per-criterion pass/fail based on threshold, overall average rounded to 3 dp.
- All covered by jest specs.

### Phase 4 — experiments + uplift (done)

- Aggregates eval score, latency, and a custom metric per variant.
- Computes `upliftPct`, a simple z-score proxy, and a categorical confidence bucket.
- Winner identification.
- Spec seeds runs, then asserts v2 wins when evals favor v2.

### Phase 5 — human-in-the-loop interventions (done)

- `requestApproval` returns `{id, decision}` where `decision` is a Promise that resolves on decide or rejects on timeout.
- Queue broadcasts `intervention.pending` and `intervention.decided` so other services can react.
- Idempotent `approve`/`reject` — if the state is already final, returns the existing record.

### Phase 6 — UI (done)

- Dashboard, run list, waterfall viewer, eval page, experiment comparison, intervention queue.
- Components tested in isolation: `WaterfallChart` (bar widths), `VariantDiff` (uplift color/classes), `InterventionCard` (button callbacks).

### Phase 7 — demo agent + seed (done)

- Deterministic matchmaker with 2 variants (`v1`, `v2`) and mulberry32 seeded RNG.
- Seed populates 20 runs, 1 suite (3 criteria), 2 experiments, 2 pending interventions.

## Milestones achieved

- All 9 backend jest specs green.
- All 5 frontend vitest specs green.
- `npm run build` green for both.
- `npm run seed` prints deterministic counts.

## Production next steps

1. **Real RabbitMQ + OpenTelemetry compliance.** Swap the in-process queue for amqplib; map our span + event shape onto OTLP so customers can ship traces from any instrumented codebase.
2. **Vector DB for trace search.** Index span attributes + LLM prompts with `pgvector` or Turbopuffer to let operators search for "runs where the agent misread the user's major" in seconds.
3. **RL-based ranker for the matchmaker.** Replace the heuristic scoring LLM span with a contextual bandit that learns from human feedback captured in the intervention queue.
4. **Sampling + cardinality control.** Head/tail sampling per agent, per variant; drop noisy attributes before persisting.
5. **Multi-tenant auth.** Clerk or Auth.js; scoped read/write tokens for ingestion vs dashboard.
6. **Cost attribution.** Already capture `llmCost` per span — roll up to run, agent, variant, tenant.
7. **Eval drift alerts.** Watch `EvalResult.overall` by suite+variant and alert on regressions.
8. **Deployment.** Nest API on Fly.io with Managed Postgres/MongoDB Atlas; Next.js on Vercel; Upstash Redis.
