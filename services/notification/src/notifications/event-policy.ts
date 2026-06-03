import { NotificationSetting } from './entities/notification-setting.entity';

/**
 * Canonical notification action names published onto the shared `notifications`
 * Bull queue by the other services.
 */
export const NotificationAction = {
  LISTING_APPROVED: 'listing_approved',
  LISTING_REJECTED: 'listing_rejected',
  LISTING_EXPIRY_WARNING: 'listing_expiry_warning',
  APPOINTMENT_NEW: 'appointment_new',
  APPOINTMENT_CONFIRMED: 'appointment_confirmed',
  APPOINTMENT_REJECTED: 'appointment_rejected',
  APPOINTMENT_CANCELLED: 'appointment_cancelled',
  APPOINTMENT_REMINDER: 'appointment_reminder',
  FAVORITE_STATUS_CHANGE: 'favorite_status_change',
} as const;

export type NotificationActionType =
  (typeof NotificationAction)[keyof typeof NotificationAction];

/** Which user-preference toggle gates each action. */
type PrefKey =
  | 'listing_approved'
  | 'listing_expiry'
  | 'appointment_updates'
  | 'favorite_status_change';

const ACTION_TO_PREF: Record<string, PrefKey> = {
  [NotificationAction.LISTING_APPROVED]: 'listing_approved',
  [NotificationAction.LISTING_REJECTED]: 'listing_approved',
  [NotificationAction.LISTING_EXPIRY_WARNING]: 'listing_expiry',
  [NotificationAction.APPOINTMENT_NEW]: 'appointment_updates',
  [NotificationAction.APPOINTMENT_CONFIRMED]: 'appointment_updates',
  [NotificationAction.APPOINTMENT_REJECTED]: 'appointment_updates',
  [NotificationAction.APPOINTMENT_CANCELLED]: 'appointment_updates',
  [NotificationAction.APPOINTMENT_REMINDER]: 'appointment_updates',
  [NotificationAction.FAVORITE_STATUS_CHANGE]: 'favorite_status_change',
};

export interface ChannelConfig {
  email: boolean;
  inApp: boolean;
}

const CHANNELS: Record<string, ChannelConfig> = {
  [NotificationAction.LISTING_APPROVED]: { email: true, inApp: true },
  [NotificationAction.LISTING_REJECTED]: { email: true, inApp: true },
  [NotificationAction.LISTING_EXPIRY_WARNING]: { email: true, inApp: true },
  [NotificationAction.APPOINTMENT_NEW]: { email: false, inApp: true },
  [NotificationAction.APPOINTMENT_CONFIRMED]: { email: true, inApp: true },
  [NotificationAction.APPOINTMENT_REJECTED]: { email: true, inApp: true },
  [NotificationAction.APPOINTMENT_CANCELLED]: { email: true, inApp: true },
  [NotificationAction.APPOINTMENT_REMINDER]: { email: true, inApp: true },
  [NotificationAction.FAVORITE_STATUS_CHANGE]: { email: false, inApp: true },
};

/** True when `action` is a recognised notification action. */
export function isKnownAction(action: string): boolean {
  return action in ACTION_TO_PREF;
}

/**
 * Whether the user wants to receive notifications for this action.
 *
 * If the user has no settings row (`setting === null`) the default is to send
 * everything — matching the DB column defaults (all TRUE).
 */
export function isActionEnabled(
  setting: NotificationSetting | null | undefined,
  action: string,
): boolean {
  const pref = ACTION_TO_PREF[action];
  if (!pref) return false; // unknown action → never send
  if (!setting) return true; // no explicit settings → all enabled
  return setting[pref] !== false;
}

/** Channels (email / in-app) configured for an action. */
export function getChannels(action: string): ChannelConfig {
  return CHANNELS[action] ?? { email: false, inApp: false };
}
