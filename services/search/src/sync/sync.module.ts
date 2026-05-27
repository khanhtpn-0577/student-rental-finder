import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ListingSyncProcessor } from './listing-sync.processor';

/**
 * SyncModule registers the 'search-sync' Bull queue consumer.
 *
 * The Listing Service publishes events onto the 'search-sync' queue whenever
 * a listing is created, updated, approved, rejected, deleted, or expired.
 * This module consumes those events and keeps the Elasticsearch index in sync.
 */
@Module({
  imports: [
    BullModule.registerQueue({
      name: 'search-sync',
    }),
  ],
  providers: [ListingSyncProcessor],
})
export class SyncModule {}
