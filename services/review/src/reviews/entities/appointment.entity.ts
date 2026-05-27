import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Minimal Appointment entity used only for querying the shared appointments table.
 * The full entity lives in the appointment service.
 */
@Entity('appointments')
export class Appointment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  listing_id: string;

  @Column({ type: 'uuid', nullable: false })
  student_id: string;

  @Column({ type: 'varchar', nullable: false })
  status: string;
}
