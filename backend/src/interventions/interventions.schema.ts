import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { InterventionStatus } from '../common/types';

@Schema({ collection: 'interventions' })
export class InterventionDoc {
  @Prop({ required: true, unique: true, index: true })
  id!: string;

  @Prop({ required: true, index: true })
  runId!: string;

  @Prop({ required: true })
  action!: string;

  @Prop({ type: Object, default: {} })
  proposal!: Record<string, unknown>;

  @Prop({ required: true, type: String, default: 'pending' })
  status!: InterventionStatus;

  @Prop({ required: true })
  createdAt!: number;

  @Prop({ type: Number, default: null })
  decidedAt!: number | null;

  @Prop({ type: String, default: null })
  decidedBy!: string | null;
}
export type InterventionDocument = HydratedDocument<InterventionDoc>;
export const InterventionSchema = SchemaFactory.createForClass(InterventionDoc);
