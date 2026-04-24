import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InterventionDoc, InterventionSchema } from './interventions.schema';
import { InterventionsService } from './interventions.service';
import { InterventionsController } from './interventions.controller';

@Module({
  imports: [MongooseModule.forFeature([{ name: InterventionDoc.name, schema: InterventionSchema }])],
  providers: [InterventionsService],
  controllers: [InterventionsController],
  exports: [InterventionsService, MongooseModule],
})
export class InterventionsModule {}
