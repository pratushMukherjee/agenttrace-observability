import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RunEventDoc, RunEventSchema, SpanDoc, SpanSchema } from './traces.schema';
import { TracesService } from './traces.service';
import { TracesController } from './traces.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: SpanDoc.name, schema: SpanSchema },
      { name: RunEventDoc.name, schema: RunEventSchema },
    ]),
  ],
  providers: [TracesService],
  controllers: [TracesController],
  exports: [TracesService, MongooseModule],
})
export class TracesModule {}
