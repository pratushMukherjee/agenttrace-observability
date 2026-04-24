import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { EvalCriterion, PerCriterionScore } from '../common/types';

@Schema({ collection: 'eval_suites' })
export class EvalSuiteDoc {
  @Prop({ required: true, unique: true, index: true })
  id!: string;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  targetAgent!: string;

  @Prop({ type: Array, default: [] })
  criteria!: EvalCriterion[];
}
export type EvalSuiteDocument = HydratedDocument<EvalSuiteDoc>;
export const EvalSuiteSchema = SchemaFactory.createForClass(EvalSuiteDoc);

@Schema({ collection: 'eval_results' })
export class EvalResultDoc {
  @Prop({ required: true, index: true })
  runId!: string;

  @Prop({ required: true, index: true })
  suiteId!: string;

  @Prop({ type: Array, default: [] })
  per_criterion!: PerCriterionScore[];

  @Prop({ required: true })
  overall!: number;

  @Prop({ required: true })
  passed!: boolean;

  @Prop({ required: true })
  createdAt!: number;
}
export type EvalResultDocument = HydratedDocument<EvalResultDoc>;
export const EvalResultSchema = SchemaFactory.createForClass(EvalResultDoc);
