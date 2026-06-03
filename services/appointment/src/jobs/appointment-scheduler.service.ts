import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';

/**
 * Periodically enqueues background jobs onto the `appointment-jobs` queue.
 * The actual work is performed by {@link AppointmentJobsProcessor}.
 */
@Injectable()
export class AppointmentSchedulerService {
  private readonly logger = new Logger(AppointmentSchedulerService.name);

  constructor(
    @InjectQueue('appointment-jobs')
    private readonly appointmentJobsQueue: Queue,
  ) {}

  private enqueue(name: string): Promise<unknown> {
    return this.appointmentJobsQueue
      .add(
        name,
        {},
        {
          removeOnComplete: true,
          removeOnFail: false,
          attempts: 3,
          backoff: { type: 'exponential', delay: 5000 },
        },
      )
      .catch((err) => {
        this.logger.error(`Failed to enqueue "${name}" job`, err as Error);
        return undefined;
      });
  }

  /**
   * Every 5 minutes — auto-complete confirmed appointments past their time
   * (Requirement 6.6: within 10 minutes of the scheduled time).
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async scheduleCompletionCheck(): Promise<void> {
    this.logger.log('Scheduling check-completed job...');
    await this.enqueue('check-completed');
  }

  /**
   * Every 5 minutes — send "1 hour to go" reminders.
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async scheduleOneHourReminder(): Promise<void> {
    this.logger.log('Scheduling check-reminder-1h job...');
    await this.enqueue('check-reminder-1h');
  }

  /**
   * Every hour — send "24 hours to go" reminders.
   */
  @Cron(CronExpression.EVERY_HOUR)
  async scheduleTwentyFourHourReminder(): Promise<void> {
    this.logger.log('Scheduling check-reminder-24h job...');
    await this.enqueue('check-reminder-24h');
  }
}
