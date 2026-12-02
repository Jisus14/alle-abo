// Shared subscription types and fallback normalizers for local/cloud data.

export type Cycle = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

// 0 means all-day calendar event, otherwise duration in minutes
export type CalendarDuration = 30 | 60 | 0;

export interface UserSettings {
  notificationsEnabled: boolean;
  defaultReminderTime: string;
  defaultSyncCalendar: boolean;
  defaultCalendarTime: string;
  defaultCalendarDuration: CalendarDuration;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  notificationsEnabled: true,
  defaultReminderTime: '09:00',
  defaultSyncCalendar: true,
  defaultCalendarTime: '09:00',
  defaultCalendarDuration: 60,
};

// Boolean flags are stored as 0 or 1 to match SQLite columns directly
export interface Subscription {
  id: string;
  userId: string;
  name: string;
  price: number;
  cycle: Cycle;
  nextBillingDate: string;
  renewalDate: string;
  minTermMonths: number | null;
  noticeDays: number;
  trackCancellation: number;
  isTrial: number;
  trialEndDate: string | null;
  notificationsEnabled: number;
  customReminderDate: string | null;
  reminderTime: string;
  calendarTime: string;
  calendarDuration: CalendarDuration;
  canceled: number;
  notificationId: string | null;
  calendarEventId: string | null;
}

export function normalizeCalendarDuration(value: unknown): CalendarDuration {
  const num = Number(value);
  if (num === 0 || num === 30 || num === 60) return num;
  return DEFAULT_USER_SETTINGS.defaultCalendarDuration;
}

export function normalizeHHMM(value: unknown, fallback = '09:00'): string {
  if (typeof value !== 'string') return fallback;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return fallback;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return fallback;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Guard against missing or malformed fields when loading older local or cloud settings
export function normalizeUserSettings(raw: unknown): UserSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_USER_SETTINGS };
  const obj = raw as Record<string, unknown>;
  return {
    notificationsEnabled:
      typeof obj.notificationsEnabled === 'boolean'
        ? obj.notificationsEnabled
        : DEFAULT_USER_SETTINGS.notificationsEnabled,
    defaultReminderTime: normalizeHHMM(
      obj.defaultReminderTime,
      DEFAULT_USER_SETTINGS.defaultReminderTime
    ),
    defaultSyncCalendar:
      typeof obj.defaultSyncCalendar === 'boolean'
        ? obj.defaultSyncCalendar
        : DEFAULT_USER_SETTINGS.defaultSyncCalendar,
    defaultCalendarTime: normalizeHHMM(
      obj.defaultCalendarTime,
      DEFAULT_USER_SETTINGS.defaultCalendarTime
    ),
    defaultCalendarDuration: normalizeCalendarDuration(obj.defaultCalendarDuration),
  };
}
