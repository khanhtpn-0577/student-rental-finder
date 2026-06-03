import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum DevicePlatform {
  WEB = 'web',
}

/**
 * Web Push device tokens (optional channel). Stored for completeness so the
 * service can later target browser push subscriptions per user.
 */
@Entity('device_tokens')
@Index('idx_device_tokens_user_id', ['user_id'])
export class DeviceToken {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  user_id: string;

  @Column({ type: 'text', nullable: false })
  token: string;

  @Column({ type: 'enum', enum: DevicePlatform, default: DevicePlatform.WEB })
  platform: DevicePlatform;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;
}
