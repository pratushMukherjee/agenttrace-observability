import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { AgentRun, EvalCriterion } from '../common/types';
import { JudgeOutput, LLMService } from './llm.interface';

/**
 * Deterministic mock LLM. Produces stable scores from a hash of (runId, variant, criterion.name)
 * plus a small boost to variant v2 so experiment uplift tests have signal.
 */
@Injectable()
export class MockLLMService implements LLMService {
  modelId(): string {
    return 'mock-llm/v1';
  }

  async judge(criterion: EvalCriterion, run: AgentRun): Promise<JudgeOutput> {
    const key = `${run.runId}|${run.variant}|${criterion.name}`;
    const digest = createHash('sha256').update(key).digest();
    // map first 4 bytes to a 0..1 number
    const int = digest.readUInt32BE(0);
    let score = int / 0xffffffff;
    // nudge by variant so v2 tests show uplift
    if (run.variant === 'v2') score = Math.min(1, score * 0.5 + 0.5);
    else if (run.variant === 'v1') score = Math.max(0, score * 0.5 + 0.2);
    // round to 3 decimals for stable output
    score = Math.round(score * 1000) / 1000;
    const rationale =
      `Mock judge for "${criterion.name}": run ${run.runId} variant ${run.variant} ` +
      `scored ${score.toFixed(3)} (threshold ${criterion.threshold}).`;
    return { score, rationale };
  }

  async complete(prompt: string): Promise<string> {
    const tag = createHash('sha256').update(prompt).digest('hex').slice(0, 8);
    return `[mock:${tag}] completion for ${prompt.length} chars`;
  }
}
