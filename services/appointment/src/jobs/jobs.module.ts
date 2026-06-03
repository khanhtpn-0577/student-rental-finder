import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { AppointmentsModule } from '../appointments/appointments.module';
import { AppointmentSchedulerService } from './appointment-scheduler.service';
import { AppointmentJobsProcessor } from './appointment-jobs.processor';

@Module({
  imports: [
    AppointmentsModule,
    BullModule.registerQueue({ name: 'appointment-jobs' }),
    BullModule.registerQueue({ name: 'notifications' }),
  ],
  providers: [AppointmentSchedulerService, AppointmentJobsProcessor],
})
export class JobsModule {}
