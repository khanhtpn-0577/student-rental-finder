import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Minimal Listing entity — used only to resolve the landlord of a listing when
 * fanning out appointment reminders to both parties. The full entity lives in
 * the listing service.
 */
@Entity('listings')
export class Listing {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  landlord_id: string;
}
