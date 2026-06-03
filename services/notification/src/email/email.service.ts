import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import { CircuitBreaker } from './circuit-breaker';
import { retryWithBackoff, RetryOptions } from './retry';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

/**
 * Sends transactional emails with two layers of resilience:
 *   1. Retry with exponential backoff (3 attempts: 1s, 2s, 4s).
 *   2. A circuit breaker that trips after 5 consecutive failures, so a dead
 *      provider stops being hammered.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly fromAddress: string;
  private readonly fromName: string;

  /** Exposed so the circuit state can be observed/monitored. */
  readonly circuitBreaker = new CircuitBreaker({
    failureThreshold: 5,
    resetTimeoutMs: 30_000,
  });

  private transporter: nodemailer.Transporter;
  private retryOptions: RetryOptions = { maxAttempts: 3, baseDelayMs: 1000 };

  constructor(private readonly configService: ConfigService) {
    this.fromAddress = this.configService.get<string>(
      'EMAIL_FROM_ADDRESS',
      'no-reply@student-rental-finder.com',
    );
    this.fromName = this.configService.get<string>(
      'EMAIL_FROM_NAME',
      'Student Rental Finder',
    );
    this.transporter = this.buildTransporter();
  }

  private buildTransporter(): nodemailer.Transporter {
    const sendgridKey = this.configService.get<string>('SENDGRID_API_KEY');

    // Production: route through SendGrid's SMTP relay when an API key is set.
    if (sendgridKey && !sendgridKey.startsWith('SG.replace')) {
      return nodemailer.createTransport({
        host: 'smtp.sendgrid.net',
        port: 587,
        auth: { user: 'apikey', pass: sendgridKey },
      });
    }

    // Local/dev: a plain SMTP server such as Mailhog/Mailtrap.
    return nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'localhost'),
      port: this.configService.get<number>('SMTP_PORT', 1025),
      secure: false,
    });
  }

  /**
   * Attempt to deliver an email. Returns true on success, false if the message
   * could not be delivered (retries exhausted or circuit open). Never throws —
   * notification delivery must not break the calling consumer.
   */
  async send(message: EmailMessage): Promise<boolean> {
    try {
      await this.circuitBreaker.execute(() =>
        retryWithBackoff(
          () =>
            this.transporter.sendMail({
              from: `"${this.fromName}" <${this.fromAddress}>`,
              to: message.to,
              subject: message.subject,
              html: message.html,
            }),
          this.retryOptions,
        ),
      );
      return true;
    } catch (err) {
      this.logger.error(
        `Failed to send email to ${message.to} (circuit=${this.circuitBreaker.getState()})`,
        err as Error,
      );
      return false;
    }
  }

  // ─── Testing seams ───────────────────────────────────────────────────────

  /** @internal Replace the underlying transport (used in unit tests). */
  setTransporterForTesting(transporter: nodemailer.Transporter): void {
    this.transporter = transporter;
  }

  /** @internal Override retry options (e.g. zero-delay sleeps in tests). */
  setRetryOptionsForTesting(options: RetryOptions): void {
    this.retryOptions = options;
  }
}
