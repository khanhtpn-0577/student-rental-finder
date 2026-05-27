import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('review_reports')
export class ReviewReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  review_id: string;

  @Column({ type: 'uuid', nullable: false })
  reporter_id: string;

  @Column({ type: 'text', nullable: false })
  reason: string;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;
}
