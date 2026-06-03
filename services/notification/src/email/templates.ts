import { NotificationAction } from '../notifications/event-policy';

export interface EmailContent {
  subject: string;
  html: string;
}

function wrap(title: string, body: string): string {
  return `
  <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto;">
    <h2 style="color: #1a73e8;">${title}</h2>
    <p>${body}</p>
    <hr style="border:none;border-top:1px solid #eee;margin:24px 0;" />
    <p style="color:#888;font-size:12px;">Student Rental Finder — Email tự động, vui lòng không trả lời.</p>
  </div>`;
}

/**
 * Build the email subject/body for a notification action. Returns null when the
 * action has no email template (in-app only).
 */
export function buildEmail(
  action: string,
  payload: Record<string, any> = {},
): EmailContent | null {
  switch (action) {
    case NotificationAction.LISTING_APPROVED:
      return {
        subject: 'Tin trọ của bạn đã được phê duyệt',
        html: wrap(
          'Tin trọ đã được phê duyệt',
          'Tin trọ của bạn đã được phê duyệt và hiện đang hiển thị với sinh viên đang tìm phòng.',
        ),
      };
    case NotificationAction.LISTING_REJECTED:
      return {
        subject: 'Tin trọ của bạn chưa được phê duyệt',
        html: wrap(
          'Tin trọ bị từ chối',
          'Rất tiếc, tin trọ của bạn chưa được phê duyệt. Vui lòng kiểm tra lại nội dung và gửi lại.',
        ),
      };
    case NotificationAction.LISTING_EXPIRY_WARNING:
      return {
        subject: 'Tin trọ của bạn sắp hết hạn',
        html: wrap(
          'Tin trọ sắp hết hạn',
          'Tin trọ của bạn sẽ hết hạn trong vòng 7 ngày tới. Hãy gia hạn để tiếp tục hiển thị với sinh viên.',
        ),
      };
    case NotificationAction.APPOINTMENT_CONFIRMED:
      return {
        subject: 'Lịch hẹn xem trọ của bạn đã được xác nhận',
        html: wrap(
          'Lịch hẹn đã được xác nhận',
          'Chủ trọ đã xác nhận lịch hẹn xem trọ của bạn. Thông tin liên lạc của chủ trọ đã được chia sẻ để bạn tiện liên hệ.',
        ),
      };
    case NotificationAction.APPOINTMENT_REJECTED:
      return {
        subject: 'Lịch hẹn xem trọ của bạn đã bị từ chối',
        html: wrap(
          'Lịch hẹn bị từ chối',
          'Rất tiếc, chủ trọ không thể tiếp nhận lịch hẹn xem trọ của bạn vào thời điểm này.',
        ),
      };
    case NotificationAction.APPOINTMENT_CANCELLED:
      return {
        subject: 'Một lịch hẹn xem trọ đã bị hủy',
        html: wrap(
          'Lịch hẹn đã bị hủy',
          'Một lịch hẹn xem trọ liên quan đến bạn vừa bị hủy.',
        ),
      };
    case NotificationAction.APPOINTMENT_REMINDER: {
      const when = payload.reminderType === '1h' ? '1 tiếng' : '24 tiếng';
      return {
        subject: `Nhắc nhở: lịch hẹn xem trọ sau ${when} nữa`,
        html: wrap(
          'Nhắc nhở lịch hẹn',
          `Bạn có một lịch hẹn xem trọ sẽ diễn ra sau khoảng ${when} nữa. Đừng quên nhé!`,
        ),
      };
    }
    default:
      // appointment_new and favorite_status_change are in-app only.
      return null;
  }
}
