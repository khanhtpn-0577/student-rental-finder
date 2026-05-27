import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum ReviewMediaType {
  IMAGE = 'image',
  VIDEO = 'video',
}

@Entity('review_media')
export class ReviewMedia {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  review_id: string;

  @Column({
    type: 'enum',
    enum: ReviewMediaType,
    nullable: false,
  })
  type: ReviewMediaType;

  @Column({ type: 'text', nullable: false })
  original_url: string;

  @Column({ type: 'text', nullable: true, default: null })
  thumbnail_url: string | null;

  @Column({ type: 'text', nullable: true, default: null })
  medium_url: string | null;

  @Column({ type: 'int', default: 0 })
  sort_order: number;

  @Column({ type: 'bigint', nullable: false })
  file_size_bytes: number;

  @Column({ type: 'int', nullable: true, default: null })
  duration_seconds: number | null;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;
}
