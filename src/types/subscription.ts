// Shared subscription, category, reminder, and user-settings types with safe normalizers.

export type Cycle = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export type CalendarDuration = 30 | 60 | 0;

export type SubscriptionCategory =
  | 'streaming'
  | 'music'
  | 'fitness'
  | 'news'
  | 'software'
  | 'mobile'
  | 'other';

export type ReminderLeadDays = 1 | 3 | 7 | 14 | 30;

export const REMINDER_LEAD_DAYS_OPTIONS: readonly ReminderLeadDays[] = [1, 3, 7, 14, 30];

export interface UserSettings {
  notificationsEnabled: boolean;
  defaultReminderTime: string;
  defaultChargeReminder: boolean;
  defaultSyncCalendar: boolean;
  defaultCalendarTime: string;
  defaultCalendarDuration: CalendarDuration;
}

export const DEFAULT_USER_SETTINGS: UserSettings = {
  notificationsEnabled: true,
  defaultReminderTime: '09:00',
  defaultChargeReminder: false,
  defaultSyncCalendar: true,
  defaultCalendarTime: '09:00',
  defaultCalendarDuration: 60,
};

export interface Subscription {
  id: string;
  userId: string;
  name: string;
  price: number;
  cycle: Cycle;
  category: SubscriptionCategory;
  nextBillingDate: string;
  renewalDate: string;
  // Original day-of-month (1-31) preserved so short months/non-leap Febs overflow to the 1st (e.g. Mar 1) and later return to e.g. the 30th
  billingAnchorDay: number | null;
  renewalAnchorDay: number | null;
  minTermMonths: number | null;
  noticeDays: number;
  trackCancellation: number;
  isTrial: number;
  trialEndDate: string | null;
  cancelUrl: string | null;
  notes: string | null;
  contractEndDate: string | null;
  archived: number;
  notificationsEnabled: number;
  reminderLeadDays: ReminderLeadDays;
  customReminderDate: string | null;
  reminderTime: string;
  chargeReminderEnabled: number;
  calendarTime: string;
  calendarDuration: CalendarDuration;
  canceled: number;
  notificationId: string | null;
  chargeNotificationId: string | null;
  calendarEventId: string | null;
}

const VALID_CATEGORIES = new Set<SubscriptionCategory>([
  'streaming',
  'music',
  'fitness',
  'news',
  'software',
  'mobile',
  'other',
]);

export function extractDayFromYMD(ymd: string | null | undefined): number | null {
  if (typeof ymd !== 'string') return null;
  const match = /^\d{4}-\d{2}-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  const day = Number(match[1]);
  return Number.isInteger(day) && day >= 1 && day <= 31 ? day : null;
}

export function normalizeAnchorDay(
  value: unknown,
  fallbackYMD?: string | null
): number | null {
  const num = Number(value);
  if (Number.isInteger(num) && num >= 1 && num <= 31) {
    return num;
  }
  return extractDayFromYMD(fallbackYMD);
}

export function normalizeCategory(value: unknown): SubscriptionCategory {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase() as SubscriptionCategory;
    if (VALID_CATEGORIES.has(lower)) return lower;
  }
  return 'other';
}

export function normalizeReminderLeadDays(
  value: unknown,
  fallback: ReminderLeadDays = 7
): ReminderLeadDays {
  const num = Number(value);
  if (num === 1 || num === 3 || num === 7 || num === 14 || num === 30) {
    return num;
  }
  return fallback;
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
    defaultChargeReminder:
      typeof obj.defaultChargeReminder === 'boolean'
        ? obj.defaultChargeReminder
        : DEFAULT_USER_SETTINGS.defaultChargeReminder,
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
