import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Per-user notification preferences. A row may not exist for every user;
 * absent settings are treated as "all enabled" (the DB column defaults are TRUE).
 */
@Entity('notification_settings')
export class NotificationSetting {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false, unique: true })
  user_id: string;

  @Column({ type: 'boolean', default: true })
  listing_approved: boolean;

  @Column({ type: 'boolean', default: true })
  listing_expiry: boolean;

  @Column({ type: 'boolean', default: true })
  appointment_updates: boolean;

  @Column({ type: 'boolean', default: true })
  favorite_status_change: boolean;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
