import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Minimal User entity — used only to resolve a recipient's email address and
 * display name when composing notification emails. The full entity lives in
 * the auth service.
 */
@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  email: string;

  @Column({ type: 'varchar', length: 255 })
  full_name: string;
}
