import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { TracesService } from './traces.service';
import { IngestSpansDto } from './traces.dto';

@Controller('v1/traces')
export class TracesController {
  constructor(private readonly traces: TracesService) {}

  @Post()
  async ingest(@Body() body: IngestSpansDto) {
    if (!body || !Array.isArray(body.spans)) throw new BadRequestException('spans[] required');
    const events = (body.events ?? []).map((e) => ({
      type: e.type,
      atMs: e.atMs,
      payload: e.payload ?? {},
      runId: e.runId,
    }));
    return this.traces.ingest(body.spans, events);
  }

  @Get()
  async list(
    @Query('agentName') agentName?: string,
    @Query('variant') variant?: string,
    @Query('limit') limit?: string,
  ) {
    return this.traces.listRuns({
      agentName,
      variant,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get(':runId')
  async byId(@Param('runId') runId: string) {
    const run = await this.traces.getRun(runId);
    if (!run) throw new NotFoundException(`run ${runId} not found`);
    return run;
  }
}
