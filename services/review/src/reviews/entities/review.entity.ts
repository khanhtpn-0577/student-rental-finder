import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';

@Entity('reviews')
@Unique(['listing_id', 'student_id'])
export class Review {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  listing_id: string;

  @Column({ type: 'uuid', nullable: false })
  student_id: string;

  @Column({ type: 'int', nullable: false })
  overall_score: number;

  @Column({ type: 'int', nullable: true, default: null })
  cleanliness_score: number | null;

  @Column({ type: 'int', nullable: true, default: null })
  security_score: number | null;

  @Column({ type: 'int', nullable: true, default: null })
  landlord_score: number | null;

  @Column({ type: 'int', nullable: true, default: null })
  location_score: number | null;

  @Column({ type: 'text', nullable: true, default: null })
  content: string | null;

  @Column({ type: 'boolean', default: false })
  is_hidden: boolean;

  @Column({ type: 'int', default: 0 })
  report_count: number;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updated_at: Date;
}
