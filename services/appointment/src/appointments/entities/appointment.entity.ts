import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum AppointmentStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  REJECTED = 'rejected',
  COMPLETED = 'completed',
}

/**
 * Appointment (Lịch_Hẹn_Xem_Trọ).
 *
 * Lifecycle: pending → confirmed → completed
 *                    ↘ rejected (landlord rejects, or either party cancels)
 *
 * A student may have at most one *active* (pending/confirmed) appointment for
 * a given listing at any time. This is enforced at the database level by the
 * partial unique index `uq_appointments_active_per_student_listing`
 * (see init-db.sql) and re-checked at the application level on create.
 */
@Entity('appointments')
@Index('idx_appointments_listing_id', ['listing_id'])
@Index('idx_appointments_student_id', ['student_id'])
@Index('idx_appointments_status', ['status'])
export class Appointment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  listing_id: string;

  @Column({ type: 'uuid', nullable: false })
  student_id: string;

  @Column({ type: 'timestamptz', nullable: false })
  scheduled_at: Date;

  @Column({
    type: 'enum',
    enum: AppointmentStatus,
    default: AppointmentStatus.PENDING,
  })
  status: AppointmentStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
