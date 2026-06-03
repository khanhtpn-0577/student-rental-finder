import { Inject, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmailService } from '../email/email.service';
import { buildEmail } from '../email/templates';
import { SettingsService } from './settings.service';
import {
  getChannels,
  isActionEnabled,
  isKnownAction,
  NotificationAction,
} from './event-policy';
import { REALTIME_PUSHER, RealtimePusher } from './realtime-pusher';
import { User } from './entities/user.entity';
import { Listing } from './entities/listing.entity';

export interface NotificationEvent {
  action: string;
  [key: string]: any;
}

/**
 * Core routing logic: given a notification event, work out who should be
 * notified, respect each recipient's preferences, and dispatch via the enabled
 * channels (in-app push and/or email). Deliberately free of any Socket.io
 * import so it can be unit-tested in isolation.
 */
@Injectable()
export class NotificationRouterService {
  private readonly logger = new Logger(NotificationRouterService.name);

  constructor(
    private readonly settingsService: SettingsService,
    private readonly emailService: EmailService,
    @Inject(REALTIME_PUSHER)
    private readonly pusher: RealtimePusher,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Listing)
    private readonly listingRepository: Repository<Listing>,
  ) {}

  async handle(event: NotificationEvent): Promise<void> {
    const { action } = event ?? {};
    if (!action || !isKnownAction(action)) {
      this.logger.warn(`Ignoring unknown notification action: ${action}`);
      return;
    }

    const recipients = await this.resolveRecipients(action, event);
    for (const recipientId of recipients) {
      await this.dispatchToRecipient(recipientId, action, event);
    }
  }

  /** Work out the set of user ids that should receive this event. */
  private async resolveRecipients(
    action: string,
    payload: NotificationEvent,
  ): Promise<string[]> {
    if (action === NotificationAction.APPOINTMENT_REMINDER) {
      const ids: string[] = [];
      if (payload.studentId) ids.push(payload.studentId);
      if (payload.listingId) {
        const listing = await this.listingRepository.findOne({
          where: { id: payload.listingId },
        });
        if (listing?.landlord_id) ids.push(listing.landlord_id);
      }
      return this.dedupe(ids);
    }

    // For everything else the publisher tells us the recipient explicitly.
    const candidate =
      payload.recipientId ??
      payload.landlordId ??
      payload.studentId ??
      undefined;
    return candidate ? [candidate] : [];
  }

  private async dispatchToRecipient(
    recipientId: string,
    action: string,
    payload: NotificationEvent,
  ): Promise<void> {
    // Respect the recipient's notification preferences (Requirement 8.5/8.12).
    const setting = await this.settingsService.findByUser(recipientId);
    if (!isActionEnabled(setting, action)) {
      this.logger.log(
        `Recipient ${recipientId} opted out of "${action}" — skipping`,
      );
      return;
    }

    const channels = getChannels(action);

    // In-app real-time push.
    if (channels.inApp) {
      this.pusher.pushToUser(recipientId, {
        action,
        ...payload,
        receivedAt: new Date().toISOString(),
      });
    }

    // Email.
    if (channels.email) {
      const content = buildEmail(action, payload);
      if (content) {
        const user = await this.userRepository.findOne({
          where: { id: recipientId },
        });
        if (user?.email) {
          await this.emailService.send({
            to: user.email,
            subject: content.subject,
            html: content.html,
          });
        } else {
          this.logger.warn(
            `No email on file for recipient ${recipientId} — email skipped`,
          );
        }
      }
    }
  }

  private dedupe(ids: string[]): string[] {
    return Array.from(new Set(ids.filter(Boolean)));
  }
}
