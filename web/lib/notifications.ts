import { api } from './api';

export interface NotificationSetting {
  id: string;
  user_id: string;
  listing_approved: boolean;
  listing_expiry: boolean;
  appointment_updates: boolean;
  favorite_status_change: boolean;
  updated_at: string;
}

export type NotificationSettingsInput = Partial<
  Pick<
    NotificationSetting,
    | 'listing_approved'
    | 'listing_expiry'
    | 'appointment_updates'
    | 'favorite_status_change'
  >
>;

/** Real-time event payload emitted by the notification service. */
export interface NotificationEvent {
  action: string;
  appointmentId?: string;
  listingId?: string;
  reminderType?: string;
  [key: string]: unknown;
}

export async function getNotificationSettings(): Promise<NotificationSetting> {
  const res = await api.get('/api/notifications/settings');
  return res.data as NotificationSetting;
}

export async function updateNotificationSettings(
  input: NotificationSettingsInput,
): Promise<NotificationSetting> {
  const res = await api.put('/api/notifications/settings', input);
  return res.data as NotificationSetting;
}

/** Human-friendly message + link for a real-time notification event. */
export function describeNotification(event: NotificationEvent): {
  message: string;
  href?: string;
} {
  switch (event.action) {
    case 'appointment_new':
      return {
        message: 'Bạn có một yêu cầu đặt lịch xem trọ mới.',
        href: '/dashboard/appointments',
      };
    case 'appointment_confirmed':
      return {
        message: 'Lịch hẹn xem trọ của bạn đã được xác nhận.',
        href: '/appointments',
      };
    case 'appointment_rejected':
      return {
        message: 'Lịch hẹn xem trọ của bạn đã bị từ chối.',
        href: '/appointments',
      };
    case 'appointment_cancelled':
      return {
        message: 'Một lịch hẹn xem trọ đã bị hủy.',
        href: '/appointments',
      };
    case 'appointment_reminder':
      return {
        message:
          event.reminderType === '1h'
            ? 'Nhắc nhở: bạn có lịch hẹn xem trọ trong 1 giờ tới.'
            : 'Nhắc nhở: bạn có lịch hẹn xem trọ trong 24 giờ tới.',
        href: '/appointments',
      };
    case 'listing_approved':
      return {
        message: 'Tin trọ của bạn đã được phê duyệt.',
        href: '/dashboard/listings',
      };
    case 'listing_rejected':
      return {
        message: 'Tin trọ của bạn đã bị từ chối.',
        href: '/dashboard/listings',
      };
    case 'listing_expiry':
    case 'listing_expiry_warning':
      return {
        message: 'Một tin trọ của bạn sắp hết hạn.',
        href: '/dashboard/listings',
      };
    case 'favorite_status_change':
      return {
        message: 'Một tin trọ bạn đã lưu vừa thay đổi trạng thái phòng.',
        href: event.listingId ? `/listings/${event.listingId}` : undefined,
      };
    default:
      return { message: 'Bạn có một thông báo mới.' };
  }
}
