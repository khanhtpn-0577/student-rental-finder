import { api } from './api';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'completed';

export interface StudentInfo {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

export interface Appointment {
  id: string;
  listing_id: string;
  student_id: string;
  scheduled_at: string;
  status: AppointmentStatus;
  created_at: string;
  updated_at: string;
  student?: StudentInfo;
}

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  rejected: 'Đã hủy / từ chối',
  completed: 'Đã hoàn thành',
};

export const STATUS_CLASS: Record<AppointmentStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  confirmed: 'bg-green-100 text-green-700',
  rejected: 'bg-slate-200 text-slate-600',
  completed: 'bg-brand-100 text-brand-700',
};

/** Minimum notice to cancel: 2 hours. */
export const CANCEL_WINDOW_MS = 2 * 60 * 60 * 1000;

export function canCancel(a: Appointment): boolean {
  if (a.status !== 'pending' && a.status !== 'confirmed') return false;
  return new Date(a.scheduled_at).getTime() - Date.now() >= CANCEL_WINDOW_MS;
}

export async function getMyAppointments(): Promise<Appointment[]> {
  const res = await api.get('/api/appointments/my');
  return (res.data ?? []) as Appointment[];
}

export async function cancelAppointment(id: string): Promise<void> {
  await api.patch(`/api/appointments/${id}/cancel`);
}

/** Landlord: appointments for listings the current landlord owns. */
export async function getLandlordAppointments(): Promise<Appointment[]> {
  const res = await api.get('/api/appointments/landlord');
  return (res.data ?? []) as Appointment[];
}

export async function confirmAppointment(id: string): Promise<void> {
  await api.patch(`/api/appointments/${id}/confirm`);
}

export async function rejectAppointment(id: string): Promise<void> {
  await api.patch(`/api/appointments/${id}/reject`);
}
