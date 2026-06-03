import {
  getChannels,
  isActionEnabled,
  isKnownAction,
  NotificationAction,
} from './event-policy';
import { NotificationSetting } from './entities/notification-setting.entity';

function setting(overrides: Partial<NotificationSetting>): NotificationSetting {
  return {
    id: 'x',
    user_id: 'u',
    listing_approved: true,
    listing_expiry: true,
    appointment_updates: true,
    favorite_status_change: true,
    updated_at: new Date(),
    ...overrides,
  } as NotificationSetting;
}

describe('event-policy', () => {
  describe('isKnownAction', () => {
    it('recognises documented actions and rejects unknown ones', () => {
      expect(isKnownAction(NotificationAction.APPOINTMENT_CONFIRMED)).toBe(true);
      expect(isKnownAction('totally_made_up')).toBe(false);
    });
  });

  describe('isActionEnabled', () => {
    it('defaults to enabled when the user has no settings row', () => {
      expect(
        isActionEnabled(null, NotificationAction.APPOINTMENT_CONFIRMED),
      ).toBe(true);
    });

    it('never sends for an unknown action', () => {
      expect(isActionEnabled(null, 'made_up')).toBe(false);
    });

    it('respects the appointment_updates toggle for all appointment actions', () => {
      const off = setting({ appointment_updates: false });
      for (const a of [
        NotificationAction.APPOINTMENT_NEW,
        NotificationAction.APPOINTMENT_CONFIRMED,
        NotificationAction.APPOINTMENT_REJECTED,
        NotificationAction.APPOINTMENT_CANCELLED,
        NotificationAction.APPOINTMENT_REMINDER,
      ]) {
        expect(isActionEnabled(off, a)).toBe(false);
      }
    });

    it('maps listing approve/reject to the listing_approved toggle', () => {
      const off = setting({ listing_approved: false });
      expect(isActionEnabled(off, NotificationAction.LISTING_APPROVED)).toBe(
        false,
      );
      expect(isActionEnabled(off, NotificationAction.LISTING_REJECTED)).toBe(
        false,
      );
      // Unrelated toggle stays enabled
      expect(
        isActionEnabled(off, NotificationAction.APPOINTMENT_CONFIRMED),
      ).toBe(true);
    });

    it('gates favorite status change with its own toggle', () => {
      expect(
        isActionEnabled(
          setting({ favorite_status_change: false }),
          NotificationAction.FAVORITE_STATUS_CHANGE,
        ),
      ).toBe(false);
    });
  });

  describe('getChannels', () => {
    it('appointment_new and favorite_status_change are in-app only', () => {
      expect(getChannels(NotificationAction.APPOINTMENT_NEW)).toEqual({
        email: false,
        inApp: true,
      });
      expect(getChannels(NotificationAction.FAVORITE_STATUS_CHANGE)).toEqual({
        email: false,
        inApp: true,
      });
    });

    it('appointment_confirmed and listing_approved use both channels', () => {
      expect(getChannels(NotificationAction.APPOINTMENT_CONFIRMED)).toEqual({
        email: true,
        inApp: true,
      });
      expect(getChannels(NotificationAction.LISTING_APPROVED)).toEqual({
        email: true,
        inApp: true,
      });
    });
  });
});
