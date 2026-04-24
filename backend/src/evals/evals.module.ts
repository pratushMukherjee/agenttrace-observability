import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EvalResultDoc, EvalResultSchema, EvalSuiteDoc, EvalSuiteSchema } from './eval-suite.schema';
import { EvalsService } from './evals.service';
import { EvalsController } from './evals.controller';
import { TracesModule } from '../traces/traces.module';

@Module({
  imports: [
    TracesModule,
    MongooseModule.forFeature([
      { name: EvalSuiteDoc.name, schema: EvalSuiteSchema },
      { name: EvalResultDoc.name, schema: EvalResultSchema },
    ]),
  ],
  providers: [EvalsService],
  controllers: [EvalsController],
  exports: [EvalsService, MongooseModule],
})
export class EvalsModule {}
