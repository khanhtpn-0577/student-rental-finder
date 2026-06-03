export type Role = 'student' | 'landlord';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: Role;
}
