import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum ListingStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  REJECTED = 'rejected',
  EXPIRED = 'expired',
  DELETED = 'deleted',
}

export enum RoomStatus {
  AVAILABLE = 'available',
  RENTED = 'rented',
}

@Entity('listings')
export class Listing {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  landlord_id: string;

  @Column({ type: 'varchar', nullable: false })
  title: string;

  @Column({ type: 'text', nullable: false })
  address: string;

  @Column({ type: 'varchar', nullable: false })
  city: string;

  @Column({ type: 'varchar', nullable: false })
  district: string;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: false })
  latitude: number;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: false })
  longitude: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, nullable: false })
  price: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: false })
  area: number;

  @Column({ type: 'int', nullable: false })
  available_rooms: number;

  @Column({ type: 'jsonb', nullable: false })
  amenities: Record<string, any>;

  @Column({ type: 'text', nullable: true, default: null })
  house_rules: string | null;

  @Column({ type: 'text', nullable: true, default: null })
  transport_info: string | null;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true, default: null })
  electricity_cost: number | null;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true, default: null })
  water_cost: number | null;

  @Column({
    type: 'enum',
    enum: ListingStatus,
    default: ListingStatus.PENDING,
    nullable: false,
  })
  status: ListingStatus;

  @Column({
    type: 'enum',
    enum: RoomStatus,
    default: RoomStatus.AVAILABLE,
    nullable: false,
  })
  room_status: RoomStatus;

  @Column({ type: 'timestamp', nullable: true, default: null })
  expires_at: Date | null;

  @Column({ type: 'int', default: 0 })
  view_count: number;

  @Column({ type: 'int', default: 0 })
  contact_view_count: number;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updated_at: Date;
}
