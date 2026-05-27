import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Listing, ListingStatus } from '../listings/entities/listing.entity';

@Processor('listing-jobs')
export class ListingExpiryProcessor {
  private readonly logger = new Logger(ListingExpiryProcessor.name);

  constructor(
    @InjectRepository(Listing)
    private readonly listingRepository: Repository<Listing>,
    @InjectQueue('search-sync')
    private readonly searchSyncQueue: Queue,
    @InjectQueue('notifications')
    private readonly notificationsQueue: Queue,
  ) {}

  @Process('check-expired')
  async handleExpiredListings(): Promise<void> {
    const now = new Date();

    // Find all active listings that have expired
    const expiredListings = await this.listingRepository
      .createQueryBuilder('listing')
      .select('listing.id')
      .where('listing.status = :status', { status: ListingStatus.ACTIVE })
      .andWhere('listing.expires_at < :now', { now })
      .getMany();

    if (expiredListings.length === 0) {
      this.logger.log('No expired listings found');
      return;
    }

    const listingIds = expiredListings.map((l) => l.id);

    // Batch update status to EXPIRED
    await this.listingRepository
      .createQueryBuilder()
      .update(Listing)
      .set({ status: ListingStatus.EXPIRED })
      .where('id IN (:...ids)', { ids: listingIds })
      .execute();

    this.logger.log(`Expired ${listingIds.length} listing(s): ${listingIds.join(', ')}`);

    // Publish event to search-sync queue so Search Service removes them from index
    this.searchSyncQueue
      .add({ action: 'expire', listingIds })
      .catch((err) => {
        this.logger.error('Failed to publish expire event to search-sync queue', err);
      });
  }

  @Process('check-expiry-warning')
  async handleExpiryWarnings(): Promise<void> {
    const now = new Date();
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    // Find all active listings expiring within the next 7 days
    const listings = await this.listingRepository
      .createQueryBuilder('listing')
      .where('listing.status = :status', { status: ListingStatus.ACTIVE })
      .andWhere('listing.expires_at >= :now', { now })
      .andWhere('listing.expires_at <= :sevenDays', { sevenDays: sevenDaysFromNow })
      .getMany();

    if (listings.length === 0) {
      this.logger.log('No listings expiring within 7 days');
      return;
    }

    this.logger.log(`Found ${listings.length} listing(s) expiring within 7 days`);

    // Publish expiry warning event for each listing to the notifications queue
    for (const listing of listings) {
      this.notificationsQueue
        .add({
          action: 'listing_expiry_warning',
          listingId: listing.id,
          landlordId: listing.landlord_id,
          expiresAt: listing.expires_at,
        })
        .catch((err) => {
          this.logger.error(
            `Failed to publish expiry warning for listing ${listing.id}`,
            err,
          );
        });
    }
  }
}
