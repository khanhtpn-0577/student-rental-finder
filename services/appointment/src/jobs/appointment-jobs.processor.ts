import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { AppointmentsService } from '../appointments/appointments.service';
import { Appointment } from '../appointments/entities/appointment.entity';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

@Processor('appointment-jobs')
export class AppointmentJobsProcessor {
  private readonly logger = new Logger(AppointmentJobsProcessor.name);

  constructor(
    private readonly appointmentsService: AppointmentsService,
    @InjectQueue('notifications')
    private readonly notificationsQueue: Queue,
  ) {}

  /**
   * Auto-complete confirmed appointments whose scheduled time has passed.
   */
  @Process('check-completed')
  async handleCompletion(): Promise<void> {
    const completed = await this.appointmentsService.completeOverdueAppointments();
    if (completed.length === 0) {
      this.logger.log('No overdue appointments to complete');
    }
  }

  /**
   * Reminder ~24h before the scheduled time. Runs hourly, so the window is
   * [now + 24h, now + 25h).
   */
  @Process('check-reminder-24h')
  async handle24hReminder(): Promise<void> {
    const appointments = await this.appointmentsService.findConfirmedInWindow(
      24 * HOUR_MS,
      25 * HOUR_MS,
    );
    this.publishReminders(appointments, '24h');
  }

  /**
   * Reminder ~1h before the scheduled time. Runs every 5 minutes, so the
   * window is [now + 60min, now + 65min).
   */
  @Process('check-reminder-1h')
  async handle1hReminder(): Promise<void> {
    const appointments = await this.appointmentsService.findConfirmedInWindow(
      60 * MINUTE_MS,
      65 * MINUTE_MS,
    );
    this.publishReminders(appointments, '1h');
  }

  private publishReminders(
    appointments: Appointment[],
    reminderType: '24h' | '1h',
  ): void {
    if (appointments.length === 0) {
      this.logger.log(`No appointments need a ${reminderType} reminder`);
      return;
    }

    this.logger.log(
      `Publishing ${appointments.length} ${reminderType} reminder(s)`,
    );

    for (const appointment of appointments) {
      // The notification service resolves the landlord from the listing and
      // notifies both the student and the landlord.
      this.notificationsQueue
        .add({
          action: 'appointment_reminder',
          reminderType,
          appointmentId: appointment.id,
          listingId: appointment.listing_id,
          studentId: appointment.student_id,
          scheduledAt: appointment.scheduled_at,
        })
        .catch((err) => {
          this.logger.error(
            `Failed to publish ${reminderType} reminder for appointment ${appointment.id}`,
            err as Error,
          );
        });
    }
  }
}
