import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import {
  NotificationEvent,
  NotificationRouterService,
} from './notification-router.service';

/**
 * Consumes events from the shared `notifications` Bull queue (published by the
 * listing, appointment and other services) and routes them to the right users.
 */
@Processor('notifications')
export class NotificationsConsumer {
  private readonly logger = new Logger(NotificationsConsumer.name);

  constructor(private readonly router: NotificationRouterService) {}

  @Process()
  async handleEvent(job: Job<NotificationEvent>): Promise<void> {
    this.logger.log(`Processing notification event: ${job.data?.action}`);
    await this.router.handle(job.data);
  }
}
