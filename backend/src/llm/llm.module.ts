import { Global, Module, Provider } from '@nestjs/common';
import { ClaudeService } from './claude.service';
import { MockLLMService } from './mock-llm.service';
import { LLM_SERVICE, LLMService } from './llm.interface';
import { createLogger } from '../common/logger';

const log = createLogger('llm');

export function shouldUseMock(): boolean {
  if (process.env.AGENTTRACE_USE_MOCK_LLM === '1') return true;
  if (!process.env.ANTHROPIC_API_KEY) return true;
  if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID) return true;
  return false;
}

const llmProvider: Provider = {
  provide: LLM_SERVICE,
  useFactory: (): LLMService => {
    if (shouldUseMock()) {
      log.info('using mock LLM');
      return new MockLLMService();
    }
    log.info('using Anthropic Claude');
    return new ClaudeService();
  },
};

@Global()
@Module({
  providers: [llmProvider, MockLLMService],
  exports: [llmProvider, MockLLMService],
})
export class LLMModule {}
