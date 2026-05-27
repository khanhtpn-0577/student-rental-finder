import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';

@Injectable()
export class ListingSchedulerService {
  private readonly logger = new Logger(ListingSchedulerService.name);

  constructor(
    @InjectQueue('listing-jobs')
    private readonly listingJobsQueue: Queue,
  ) {}

  /**
   * Every day at 00:00 — add a job to check and expire listings
   */
  @Cron('0 0 * * *')
  async scheduleExpiredListingsCheck(): Promise<void> {
    this.logger.log('Scheduling check-expired job...');
    await this.listingJobsQueue.add('check-expired', {}, {
      removeOnComplete: true,
      removeOnFail: false,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
    });
  }

  /**
   * Every day at 08:00 — add a job to check listings expiring within 7 days
   */
  @Cron('0 8 * * *')
  async scheduleExpiryWarningCheck(): Promise<void> {
    this.logger.log('Scheduling check-expiry-warning job...');
    await this.listingJobsQueue.add('check-expiry-warning', {}, {
      removeOnComplete: true,
      removeOnFail: false,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
    });
  }
}
