import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('favorites')
export class Favorite {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: false })
  student_id: string;

  @Column({ type: 'uuid', nullable: false })
  listing_id: string;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;
}
