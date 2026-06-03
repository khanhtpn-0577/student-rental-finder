import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Minimal Listing entity used only for verifying landlord ownership of the
 * listing tied to an appointment. The full entity lives in the listing service.
 */
@Entity('listings')
export class Listing {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  landlord_id: string;
}
