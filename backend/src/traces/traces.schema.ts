import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { RunEvent, SpanKind, SpanStatus } from '../common/types';

@Schema({ collection: 'spans' })
export class SpanDoc {
  @Prop({ required: true, index: true, unique: true })
  id!: string;

  @Prop({ required: true, index: true })
  runId!: string;

  @Prop({ type: String, default: null })
  parentId!: string | null;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true, type: String })
  kind!: SpanKind;

  @Prop({ required: true })
  startMs!: number;

  @Prop({ required: true })
  endMs!: number;

  @Prop({ type: Object, default: {} })
  attributes!: Record<string, unknown>;

  @Prop({ required: true, type: String, default: 'ok' })
  status!: SpanStatus;
}

export type SpanDocument = HydratedDocument<SpanDoc>;
export const SpanSchema = SchemaFactory.createForClass(SpanDoc);

@Schema({ collection: 'run_events' })
export class RunEventDoc {
  @Prop({ required: true, index: true })
  runId!: string;

  @Prop({ required: true })
  type!: string;

  @Prop({ required: true })
  atMs!: number;

  @Prop({ type: Object, default: {} })
  payload!: Record<string, unknown>;
}

export type RunEventDocument = HydratedDocument<RunEventDoc>;
export const RunEventSchema = SchemaFactory.createForClass(RunEventDoc);

export function toRunEvent(doc: RunEventDocument): RunEvent {
  return { type: doc.type, atMs: doc.atMs, payload: doc.payload };
}
