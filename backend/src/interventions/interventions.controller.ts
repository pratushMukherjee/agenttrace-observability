import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { InterventionsService } from './interventions.service';
import { InterventionStatus } from '../common/types';

interface RequestInterventionDto {
  runId: string;
  action: string;
  proposal: Record<string, unknown>;
  timeoutMs?: number;
}

interface DecideDto {
  decidedBy: string;
}

@Controller('v1/interventions')
export class InterventionsController {
  constructor(private readonly service: InterventionsService) {}

  @Post()
  async request(@Body() body: RequestInterventionDto) {
    if (!body?.runId || !body?.action) throw new BadRequestException('runId and action required');
    const timeout = body.timeoutMs ?? 10_000;
    const { id } = await this.service.requestApproval(body.runId, body.action, body.proposal ?? {}, timeout);
    return { id, status: 'pending' };
  }

  @Post(':id/approve')
  async approve(@Param('id') id: string, @Body() body: DecideDto) {
    if (!body?.decidedBy) throw new BadRequestException('decidedBy required');
    return this.service.approve(id, body.decidedBy);
  }

  @Post(':id/reject')
  async reject(@Param('id') id: string, @Body() body: DecideDto) {
    if (!body?.decidedBy) throw new BadRequestException('decidedBy required');
    return this.service.reject(id, body.decidedBy);
  }

  @Get()
  async list(@Query('status') status?: InterventionStatus, @Query('limit') limit?: string) {
    return this.service.list({ status, limit: limit ? Number(limit) : undefined });
  }

  @Get(':id')
  async byId(@Param('id') id: string) {
    const found = await this.service.get(id);
    if (!found) throw new NotFoundException(`intervention ${id} not found`);
    return found;
  }
}
