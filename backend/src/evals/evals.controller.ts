import { BadRequestException, Body, Controller, Get, Post, Query } from '@nestjs/common';
import { EvalsService } from './evals.service';
import { EvalSuite } from '../common/types';

interface RunEvalDto {
  suiteId: string;
  runId: string;
}

@Controller('v1/evals')
export class EvalsController {
  constructor(private readonly evals: EvalsService) {}

  @Post('run')
  async run(@Body() body: RunEvalDto) {
    if (!body?.suiteId || !body?.runId) throw new BadRequestException('suiteId and runId required');
    return this.evals.runEval(body.suiteId, body.runId);
  }

  @Post('suites')
  async upsertSuite(@Body() body: EvalSuite) {
    if (!body?.id || !body?.name) throw new BadRequestException('suite.id and suite.name required');
    return this.evals.upsertSuite(body);
  }

  @Get('suites')
  async listSuites() {
    return this.evals.listSuites();
  }

  @Get()
  async listResults(
    @Query('suiteId') suiteId?: string,
    @Query('runId') runId?: string,
    @Query('limit') limit?: string,
  ) {
    return this.evals.listResults({
      suiteId,
      runId,
      limit: limit ? Number(limit) : undefined,
    });
  }
}
