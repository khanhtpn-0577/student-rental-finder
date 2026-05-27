import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { Listing } from '../listings/entities/listing.entity';
import { ListingExpiryProcessor } from './listing-expiry.processor';
import { ListingSchedulerService } from './listing-scheduler.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Listing]),
    BullModule.registerQueue({ name: 'listing-jobs' }),
    BullModule.registerQueue({ name: 'search-sync' }),
    BullModule.registerQueue({ name: 'notifications' }),
  ],
  providers: [ListingExpiryProcessor, ListingSchedulerService],
})
export class JobsModule {}
