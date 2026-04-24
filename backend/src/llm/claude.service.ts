import { Injectable } from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { AgentRun, EvalCriterion } from '../common/types';
import { JudgeOutput, LLMService } from './llm.interface';
import { createLogger } from '../common/logger';
import { renderJudgePrompt, parseJudgeResponse } from '../evals/judge';

const log = createLogger('claude');

/**
 * Real Anthropic SDK wrapper. Only used when ANTHROPIC_API_KEY is set and
 * the mock flag is not explicitly on. Tests always take the mock path.
 */
@Injectable()
export class ClaudeService implements LLMService {
  private readonly client: Anthropic;
  private readonly model: string;

  constructor() {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) {
      // This shouldn't be reached at runtime because the module factory
      // checks env before constructing, but we harden against misuse.
      throw new Error('ClaudeService requires ANTHROPIC_API_KEY');
    }
    this.client = new Anthropic({ apiKey: key });
    this.model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5';
  }

  modelId(): string {
    return this.model;
  }

  async judge(criterion: EvalCriterion, run: AgentRun): Promise<JudgeOutput> {
    const prompt = renderJudgePrompt(criterion, run);
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    });
    const text = response.content
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('\n')
      .trim();
    try {
      return parseJudgeResponse(text);
    } catch (err) {
      log.warn('judge parse failed, returning neutral', { err: (err as Error).message });
      return { score: 0.5, rationale: `parse-failed: ${text.slice(0, 200)}` };
    }
  }

  async complete(prompt: string): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    });
    return response.content.map((b) => (b.type === 'text' ? b.text : '')).join('\n');
  }
}
