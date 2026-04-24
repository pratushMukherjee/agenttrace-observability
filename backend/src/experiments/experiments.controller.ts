import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ExperimentsService } from './experiments.service';
import { Experiment } from '../common/types';

@Controller('v1/experiments')
export class ExperimentsController {
  constructor(private readonly experiments: ExperimentsService) {}

  @Get()
  list() {
    return this.experiments.list();
  }

  @Post()
  upsert(@Body() body: Experiment) {
    return this.experiments.upsert(body);
  }

  @Get(':id/compare')
  compare(@Param('id') id: string) {
    return this.experiments.compare(id);
  }

  @Get(':id')
  byId(@Param('id') id: string) {
    return this.experiments.get(id);
  }
}
