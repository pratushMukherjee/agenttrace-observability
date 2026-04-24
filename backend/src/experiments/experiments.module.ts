import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ExperimentDoc, ExperimentSchema, ExperimentsService } from './experiments.service';
import { ExperimentsController } from './experiments.controller';
import { TracesModule } from '../traces/traces.module';
import { EvalsModule } from '../evals/evals.module';

@Module({
  imports: [
    TracesModule,
    EvalsModule,
    MongooseModule.forFeature([{ name: ExperimentDoc.name, schema: ExperimentSchema }]),
  ],
  providers: [ExperimentsService],
  controllers: [ExperimentsController],
  exports: [ExperimentsService, MongooseModule],
})
export class ExperimentsModule {}
