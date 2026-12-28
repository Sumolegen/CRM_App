import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module';
import { InvDeliveryChallansController } from './delivery-challans.controller';
import { InvDeliveryChallansService } from './delivery-challans.service';

@Module({
  imports: [DatabaseModule],
  controllers: [InvDeliveryChallansController],
  providers: [InvDeliveryChallansService],
  exports: [InvDeliveryChallansService],
})
export class InvDeliveryChallansModule {}
