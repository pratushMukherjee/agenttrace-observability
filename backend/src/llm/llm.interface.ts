import { AgentRun, EvalCriterion } from '../common/types';

export interface JudgeOutput {
  score: number; // 0..1
  rationale: string;
}

export interface LLMService {
  /** Judge a single criterion against a run; returns a deterministic shape. */
  judge(criterion: EvalCriterion, run: AgentRun): Promise<JudgeOutput>;
  /** Free-form completion — not used in the demo path but kept for parity with SDK shape. */
  complete(prompt: string): Promise<string>;
  /** Identifier for observability. */
  modelId(): string;
}

export const LLM_SERVICE = 'LLM_SERVICE';
