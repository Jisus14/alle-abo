// Local SQLite cache for offline subscriptions and user settings.

import * as SQLite from 'expo-sqlite';
import {
  DEFAULT_USER_SETTINGS,
  Subscription,
  UserSettings,
  normalizeCalendarDuration,
  normalizeHHMM,
  normalizeUserSettings,
} from '../types/subscription';

const db = SQLite.openDatabaseSync('alleabo.db');

db.execSync(`
  CREATE TABLE IF NOT EXISTS subscriptions_v2 (
    id TEXT PRIMARY KEY NOT NULL,
    userId TEXT NOT NULL,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    cycle TEXT NOT NULL,
    nextBillingDate TEXT,
    renewalDate TEXT NOT NULL,
    minTermMonths INTEGER,
    noticeDays INTEGER NOT NULL,
    trackCancellation INTEGER NOT NULL DEFAULT 1,
    isTrial INTEGER NOT NULL DEFAULT 0,
    trialEndDate TEXT,
    notificationsEnabled INTEGER NOT NULL DEFAULT 1,
    customReminderDate TEXT,
    reminderTime TEXT NOT NULL DEFAULT '09:00',
    calendarTime TEXT NOT NULL DEFAULT '09:00',
    calendarDuration INTEGER NOT NULL DEFAULT 60,
    canceled INTEGER NOT NULL DEFAULT 0,
    notificationId TEXT,
    calendarEventId TEXT
  );

  CREATE TABLE IF NOT EXISTS user_settings (
    userId TEXT PRIMARY KEY NOT NULL,
    settingsJson TEXT NOT NULL
  );
`);

// Add newly introduced columns on older installs without wiping existing user data
const existingCols = new Set(
  db.getAllSync<{ name: string }>('PRAGMA table_info(subscriptions_v2);').map((c) => c.name)
);

const migrations: [string, string][] = [
  ['nextBillingDate', 'ALTER TABLE subscriptions_v2 ADD COLUMN nextBillingDate TEXT;'],
  ['minTermMonths', 'ALTER TABLE subscriptions_v2 ADD COLUMN minTermMonths INTEGER;'],
  [
    'trackCancellation',
    'ALTER TABLE subscriptions_v2 ADD COLUMN trackCancellation INTEGER NOT NULL DEFAULT 1;',
  ],
  ['isTrial', 'ALTER TABLE subscriptions_v2 ADD COLUMN isTrial INTEGER NOT NULL DEFAULT 0;'],
  ['trialEndDate', 'ALTER TABLE subscriptions_v2 ADD COLUMN trialEndDate TEXT;'],
  [
    'notificationsEnabled',
    'ALTER TABLE subscriptions_v2 ADD COLUMN notificationsEnabled INTEGER NOT NULL DEFAULT 1;',
  ],
  ['customReminderDate', 'ALTER TABLE subscriptions_v2 ADD COLUMN customReminderDate TEXT;'],
  [
    'reminderTime',
    "ALTER TABLE subscriptions_v2 ADD COLUMN reminderTime TEXT NOT NULL DEFAULT '09:00';",
  ],
  [
    'calendarTime',
    "ALTER TABLE subscriptions_v2 ADD COLUMN calendarTime TEXT NOT NULL DEFAULT '09:00';",
  ],
  [
    'calendarDuration',
    'ALTER TABLE subscriptions_v2 ADD COLUMN calendarDuration INTEGER NOT NULL DEFAULT 60;',
  ],
];

for (const [col, sql] of migrations) {
  if (!existingCols.has(col)) {
    db.execSync(sql);
  }
}

interface RawSubscriptionRow {
  id: string;
  userId: string;
  name: string;
  price: number;
  cycle: Subscription['cycle'];
  nextBillingDate: string | null;
  renewalDate: string;
  minTermMonths: number | null;
  noticeDays: number;
  trackCancellation: number | null;
  isTrial: number | null;
  trialEndDate: string | null;
  notificationsEnabled: number | null;
  customReminderDate: string | null;
  reminderTime: string | null;
  calendarTime: string | null;
  calendarDuration: number | null;
  canceled: number;
  notificationId: string | null;
  calendarEventId: string | null;
}

// Fill in safe defaults for rows loaded from older schema versions
function hydrateRow(row: RawSubscriptionRow): Subscription {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    price: Number(row.price ?? 0),
    cycle: row.cycle ?? 'monthly',
    nextBillingDate: row.nextBillingDate || row.renewalDate,
    renewalDate: row.renewalDate,
    minTermMonths:
      row.minTermMonths === null || row.minTermMonths === undefined
        ? null
        : Number(row.minTermMonths),
    noticeDays: Number(row.noticeDays ?? 0),
    trackCancellation:
      row.trackCancellation === null || row.trackCancellation === undefined
        ? 1
        : Number(row.trackCancellation),
    isTrial: Number(row.isTrial ?? 0),
    trialEndDate: row.trialEndDate ?? null,
    notificationsEnabled:
      row.notificationsEnabled === null || row.notificationsEnabled === undefined
        ? 1
        : Number(row.notificationsEnabled),
    customReminderDate: row.customReminderDate ?? null,
    reminderTime: normalizeHHMM(row.reminderTime, DEFAULT_USER_SETTINGS.defaultReminderTime),
    calendarTime: normalizeHHMM(row.calendarTime, DEFAULT_USER_SETTINGS.defaultCalendarTime),
    calendarDuration: normalizeCalendarDuration(row.calendarDuration),
    canceled: Number(row.canceled ?? 0),
    notificationId: row.notificationId ?? null,
    calendarEventId: row.calendarEventId ?? null,
  };
}

export function getLocalSubscriptions(userId: string): Subscription[] {
  const rows = db.getAllSync<RawSubscriptionRow>(
    'SELECT * FROM subscriptions_v2 WHERE userId = ? ORDER BY canceled ASC, name ASC;',
    [userId]
  );
  return rows.map(hydrateRow);
}

export function upsertLocalSubscription(sub: Subscription): void {
  db.runSync(
    `INSERT OR REPLACE INTO subscriptions_v2
     (id, userId, name, price, cycle, nextBillingDate, renewalDate, minTermMonths, noticeDays,
      trackCancellation, isTrial, trialEndDate, notificationsEnabled, customReminderDate, reminderTime,
      calendarTime, calendarDuration, canceled, notificationId, calendarEventId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      sub.id,
      sub.userId,
      sub.name,
      sub.price,
      sub.cycle,
      sub.nextBillingDate,
      sub.renewalDate,
      sub.minTermMonths,
      sub.noticeDays,
      sub.trackCancellation,
      sub.isTrial,
      sub.trialEndDate,
      sub.notificationsEnabled,
      sub.customReminderDate,
      sub.reminderTime,
      sub.calendarTime,
      sub.calendarDuration,
      sub.canceled,
      sub.notificationId,
      sub.calendarEventId,
    ]
  );
}

export function updateLocalNotificationId(id: string, notificationId: string | null): void {
  db.runSync('UPDATE subscriptions_v2 SET notificationId = ? WHERE id = ?;', [notificationId, id]);
}

export function deleteLocalSubscription(id: string): void {
  db.runSync('DELETE FROM subscriptions_v2 WHERE id = ?;', [id]);
}

export function clearLocalSubscriptionsForUser(userId: string): void {
  db.runSync('DELETE FROM subscriptions_v2 WHERE userId = ?;', [userId]);
  db.runSync('DELETE FROM user_settings WHERE userId = ?;', [userId]);
}

export function getLocalUserSettings(userId: string): UserSettings {
  const row = db.getFirstSync<{ settingsJson: string }>(
    'SELECT settingsJson FROM user_settings WHERE userId = ?;',
    [userId]
  );
  if (!row) return { ...DEFAULT_USER_SETTINGS };
  try {
    return normalizeUserSettings(JSON.parse(row.settingsJson));
  } catch {
    return { ...DEFAULT_USER_SETTINGS };
  }
}

export function saveLocalUserSettings(userId: string, settings: UserSettings): void {
  db.runSync(
    'INSERT OR REPLACE INTO user_settings (userId, settingsJson) VALUES (?, ?);',
    [userId, JSON.stringify(settings)]
  );
}
