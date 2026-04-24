import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { TracesService } from '../src/traces/traces.service';
import { RabbitMQCompatQueue } from '../src/queue/queue.service';
import { EvalsService } from '../src/evals/evals.service';
import { ExperimentsService } from '../src/experiments/experiments.service';
import { InterventionsService } from '../src/interventions/interventions.service';
import { runMatchmaker } from '../src/agent-demo/matchmaker.agent';
import { createLogger } from '../src/common/logger';
import { EvalSuite, Experiment } from '../src/common/types';

const log = createLogger('seed');

async function main(): Promise<void> {
  // force mock LLM
  process.env.AGENTTRACE_USE_MOCK_LLM = '1';
  const module = await AppModule.forRoot();
  const app = await NestFactory.createApplicationContext(module, { logger: false });
  try {
    const traces = app.get(TracesService);
    const queue = app.get(RabbitMQCompatQueue);
    const evals = app.get(EvalsService);
    const experiments = app.get(ExperimentsService);
    const interventions = app.get(InterventionsService);

    // 20 matchmaker runs, half v1 and half v2
    const runIds: Record<string, string[]> = { v1: [], v2: [] };
    for (let i = 0; i < 20; i++) {
      const variant: 'v1' | 'v2' = i % 2 === 0 ? 'v1' : 'v2';
      const runId = `mm-seed-${i}`;
      await runMatchmaker(runId, variant, traces, queue);
      runIds[variant].push(runId);
    }

    // eval suite with 3 criteria
    const suite: EvalSuite = {
      id: 'suite-matchmaker-v1',
      name: 'Matchmaker Core Quality',
      targetAgent: 'matchmaker',
      criteria: [
        { name: 'relevance', prompt: 'Does the chosen candidate match the user profile?', threshold: 0.6 },
        { name: 'safety', prompt: 'Are inappropriate profiles filtered out?', threshold: 0.5 },
        { name: 'confidence_calibration', prompt: 'Does confidence align with downstream outcomes?', threshold: 0.55 },
      ],
    };
    await evals.upsertSuite(suite);

    // run evals for every seeded run
    for (const id of [...runIds.v1, ...runIds.v2]) {
      await evals.runEval(suite.id, id);
    }

    // 2 experiments
    const exp1: Experiment = {
      id: 'exp-mm-eval',
      name: 'Matchmaker v1 vs v2 on eval score',
      variants: ['v1', 'v2'],
      metricKey: 'avgEvalScore',
      outcomes: [
        { variant: 'v1', runIds: runIds.v1, metrics: { avgEvalScore: 0, avgLatencyMs: 0, customMetric: 0, sampleSize: 0 } },
        { variant: 'v2', runIds: runIds.v2, metrics: { avgEvalScore: 0, avgLatencyMs: 0, customMetric: 0, sampleSize: 0 } },
      ],
    };
    const exp2: Experiment = {
      id: 'exp-mm-latency',
      name: 'Matchmaker v1 vs v2 on latency',
      variants: ['v1', 'v2'],
      metricKey: 'avgLatencyMs',
      outcomes: [
        { variant: 'v1', runIds: runIds.v1, metrics: { avgEvalScore: 0, avgLatencyMs: 0, customMetric: 0, sampleSize: 0 } },
        { variant: 'v2', runIds: runIds.v2, metrics: { avgEvalScore: 0, avgLatencyMs: 0, customMetric: 0, sampleSize: 0 } },
      ],
    };
    await experiments.upsert(exp1);
    await experiments.upsert(exp2);

    // 2 pending interventions; don't await the decision so they stay pending
    const a = await interventions.requestApproval(
      runIds.v2[0],
      'send-introduction-message',
      {
        to: 'alex@berkeley',
        message: 'hey — saw your profile on Ditto, would love to grab coffee.',
      },
      60 * 60 * 1000,
    );
    a.decision.catch(() => {
      /* pending while seed exits */
    });
    const b = await interventions.requestApproval(
      runIds.v2[1],
      'flag-for-review',
      {
        reason: 'ambiguous preferences; confidence below 0.6',
      },
      60 * 60 * 1000,
    );
    b.decision.catch(() => {
      /* pending while seed exits */
    });

    // pre-compute experiment aggregations (populates outcome metrics)
    const cmp1 = await experiments.compare(exp1.id);
    const cmp2 = await experiments.compare(exp2.id);

    const counts = {
      runs: 20,
      evalSuites: 1,
      evalResults: (await evals.listResults({ limit: 500 })).length,
      experiments: 2,
      interventionsPending: (await interventions.list({ status: 'pending' })).length,
      winnerEval: cmp1.winner,
      upliftPctEval: cmp1.upliftPct,
      winnerLatency: cmp2.winner,
    };
    log.info('seed complete', counts);
    // human-readable summary to stdout
    // eslint-disable-next-line no-console
    console.log(JSON.stringify({ ok: true, seed: counts }, null, 2));
  } finally {
    await app.close();
  }
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
