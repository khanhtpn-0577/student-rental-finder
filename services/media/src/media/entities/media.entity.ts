import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum MediaType {
  IMAGE = 'image',
  VIDEO = 'video',
}

@Entity('media')
export class Media {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  listing_id: string;

  @Column({ type: 'enum', enum: MediaType, nullable: false })
  type: MediaType;

  @Column({ type: 'varchar', nullable: false })
  original_url: string;

  @Column({ type: 'varchar', nullable: true, default: null })
  thumbnail_url: string | null;

  @Column({ type: 'varchar', nullable: true, default: null })
  medium_url: string | null;

  @Column({ type: 'int', default: 0 })
  sort_order: number;

  @Column({ type: 'int', nullable: false })
  file_size_bytes: number;

  @Column({ type: 'int', nullable: true, default: null })
  duration_seconds: number | null;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;
}
