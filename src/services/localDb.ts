// Local SQLite cache for offline subscriptions, settings, and offline-delete tombstones.

import * as SQLite from 'expo-sqlite';
import {
  DEFAULT_USER_SETTINGS,
  Subscription,
  UserSettings,
  normalizeAnchorDay,
  normalizeCalendarDuration,
  normalizeCategory,
  normalizeHHMM,
  normalizeReminderLeadDays,
  normalizeUserSettings,
} from '../types/subscription';

const db = SQLite.openDatabaseSync('alleabo.db');

db.execSync(`
  CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY NOT NULL,
    userId TEXT NOT NULL,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    cycle TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    nextBillingDate TEXT,
    renewalDate TEXT NOT NULL,
    billingAnchorDay INTEGER,
    renewalAnchorDay INTEGER,
    minTermMonths INTEGER,
    noticeDays INTEGER NOT NULL,
    trackCancellation INTEGER NOT NULL DEFAULT 1,
    isTrial INTEGER NOT NULL DEFAULT 0,
    trialEndDate TEXT,
    cancelUrl TEXT,
    notes TEXT,
    contractEndDate TEXT,
    archived INTEGER NOT NULL DEFAULT 0,
    notificationsEnabled INTEGER NOT NULL DEFAULT 1,
    reminderLeadDays INTEGER NOT NULL DEFAULT 7,
    customReminderDate TEXT,
    reminderTime TEXT NOT NULL DEFAULT '09:00',
    chargeReminderEnabled INTEGER NOT NULL DEFAULT 0,
    calendarTime TEXT NOT NULL DEFAULT '09:00',
    calendarDuration INTEGER NOT NULL DEFAULT 60,
    canceled INTEGER NOT NULL DEFAULT 0,
    notificationId TEXT,
    chargeNotificationId TEXT,
    calendarEventId TEXT
  );

  CREATE TABLE IF NOT EXISTS user_settings (
    userId TEXT PRIMARY KEY NOT NULL,
    settingsJson TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pending_deletes (
    id TEXT PRIMARY KEY NOT NULL,
    userId TEXT NOT NULL,
    deletedAt INTEGER NOT NULL
  );
`);

// Add newly introduced columns on older installs without wiping existing user data
const existingCols = new Set(
  db.getAllSync<{ name: string }>('PRAGMA table_info(subscriptions);').map((c) => c.name)
);

const migrations: [string, string][] = [
  ['category', "ALTER TABLE subscriptions ADD COLUMN category TEXT NOT NULL DEFAULT 'other';"],
  ['nextBillingDate', 'ALTER TABLE subscriptions ADD COLUMN nextBillingDate TEXT;'],
  ['billingAnchorDay', 'ALTER TABLE subscriptions ADD COLUMN billingAnchorDay INTEGER;'],
  ['renewalAnchorDay', 'ALTER TABLE subscriptions ADD COLUMN renewalAnchorDay INTEGER;'],
  ['minTermMonths', 'ALTER TABLE subscriptions ADD COLUMN minTermMonths INTEGER;'],
  [
    'trackCancellation',
    'ALTER TABLE subscriptions ADD COLUMN trackCancellation INTEGER NOT NULL DEFAULT 1;',
  ],
  ['isTrial', 'ALTER TABLE subscriptions ADD COLUMN isTrial INTEGER NOT NULL DEFAULT 0;'],
  ['trialEndDate', 'ALTER TABLE subscriptions ADD COLUMN trialEndDate TEXT;'],
  ['cancelUrl', 'ALTER TABLE subscriptions ADD COLUMN cancelUrl TEXT;'],
  ['notes', 'ALTER TABLE subscriptions ADD COLUMN notes TEXT;'],
  ['contractEndDate', 'ALTER TABLE subscriptions ADD COLUMN contractEndDate TEXT;'],
  ['archived', 'ALTER TABLE subscriptions ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;'],
  [
    'notificationsEnabled',
    'ALTER TABLE subscriptions ADD COLUMN notificationsEnabled INTEGER NOT NULL DEFAULT 1;',
  ],
  [
    'reminderLeadDays',
    'ALTER TABLE subscriptions ADD COLUMN reminderLeadDays INTEGER NOT NULL DEFAULT 7;',
  ],
  ['customReminderDate', 'ALTER TABLE subscriptions ADD COLUMN customReminderDate TEXT;'],
  [
    'reminderTime',
    "ALTER TABLE subscriptions ADD COLUMN reminderTime TEXT NOT NULL DEFAULT '09:00';",
  ],
  [
    'chargeReminderEnabled',
    'ALTER TABLE subscriptions ADD COLUMN chargeReminderEnabled INTEGER NOT NULL DEFAULT 0;',
  ],
  [
    'calendarTime',
    "ALTER TABLE subscriptions ADD COLUMN calendarTime TEXT NOT NULL DEFAULT '09:00';",
  ],
  [
    'calendarDuration',
    'ALTER TABLE subscriptions ADD COLUMN calendarDuration INTEGER NOT NULL DEFAULT 60;',
  ],
  ['chargeNotificationId', 'ALTER TABLE subscriptions ADD COLUMN chargeNotificationId TEXT;'],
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
  category: string | null;
  nextBillingDate: string | null;
  renewalDate: string;
  billingAnchorDay: number | null;
  renewalAnchorDay: number | null;
  minTermMonths: number | null;
  noticeDays: number;
  trackCancellation: number | null;
  isTrial: number | null;
  trialEndDate: string | null;
  cancelUrl: string | null;
  notes: string | null;
  contractEndDate: string | null;
  archived: number | null;
  notificationsEnabled: number | null;
  reminderLeadDays: number | null;
  customReminderDate: string | null;
  reminderTime: string | null;
  chargeReminderEnabled: number | null;
  calendarTime: string | null;
  calendarDuration: number | null;
  canceled: number;
  notificationId: string | null;
  chargeNotificationId: string | null;
  calendarEventId: string | null;
}

// Fill in safe defaults for rows loaded from older schema versions
function hydrateRow(row: RawSubscriptionRow): Subscription {
  const isTrial = Number(row.isTrial ?? 0);
  const defaultLead = isTrial === 1 ? 3 : 7;
  const nextBillingDate = row.nextBillingDate || row.renewalDate;
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    price: Number(row.price ?? 0),
    cycle: row.cycle ?? 'monthly',
    category: normalizeCategory(row.category),
    nextBillingDate,
    renewalDate: row.renewalDate,
    billingAnchorDay: normalizeAnchorDay(row.billingAnchorDay, nextBillingDate),
    renewalAnchorDay: normalizeAnchorDay(row.renewalAnchorDay, row.renewalDate),
    minTermMonths:
      row.minTermMonths === null || row.minTermMonths === undefined
        ? null
        : Number(row.minTermMonths),
    noticeDays: Number(row.noticeDays ?? 0),
    trackCancellation:
      row.trackCancellation === null || row.trackCancellation === undefined
        ? 1
        : Number(row.trackCancellation),
    isTrial,
    trialEndDate: row.trialEndDate ?? null,
    cancelUrl: row.cancelUrl ?? null,
    notes: row.notes ?? null,
    contractEndDate: row.contractEndDate ?? null,
    archived: Number(row.archived ?? 0),
    notificationsEnabled:
      row.notificationsEnabled === null || row.notificationsEnabled === undefined
        ? 1
        : Number(row.notificationsEnabled),
    reminderLeadDays: normalizeReminderLeadDays(row.reminderLeadDays, defaultLead),
    customReminderDate: row.customReminderDate ?? null,
    reminderTime: normalizeHHMM(row.reminderTime, DEFAULT_USER_SETTINGS.defaultReminderTime),
    chargeReminderEnabled: Number(row.chargeReminderEnabled ?? 0),
    calendarTime: normalizeHHMM(row.calendarTime, DEFAULT_USER_SETTINGS.defaultCalendarTime),
    calendarDuration: normalizeCalendarDuration(row.calendarDuration),
    canceled: Number(row.canceled ?? 0),
    notificationId: row.notificationId ?? null,
    chargeNotificationId: row.chargeNotificationId ?? null,
    calendarEventId: row.calendarEventId ?? null,
  };
}

export function getLocalSubscriptions(userId: string): Subscription[] {
  const rows = db.getAllSync<RawSubscriptionRow>(
    'SELECT * FROM subscriptions WHERE userId = ? ORDER BY archived ASC, canceled ASC, name ASC;',
    [userId]
  );
  return rows.map(hydrateRow);
}

export function upsertLocalSubscription(sub: Subscription): void {
  db.runSync(
    `INSERT OR REPLACE INTO subscriptions
     (id, userId, name, price, cycle, category, nextBillingDate, renewalDate, billingAnchorDay,
      renewalAnchorDay, minTermMonths, noticeDays,
      trackCancellation, isTrial, trialEndDate, cancelUrl, notes, contractEndDate, archived,
      notificationsEnabled, reminderLeadDays, customReminderDate, reminderTime, chargeReminderEnabled,
      calendarTime, calendarDuration, canceled, notificationId, chargeNotificationId, calendarEventId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      sub.id,
      sub.userId,
      sub.name,
      sub.price,
      sub.cycle,
      sub.category,
      sub.nextBillingDate,
      sub.renewalDate,
      sub.billingAnchorDay,
      sub.renewalAnchorDay,
      sub.minTermMonths,
      sub.noticeDays,
      sub.trackCancellation,
      sub.isTrial,
      sub.trialEndDate,
      sub.cancelUrl,
      sub.notes,
      sub.contractEndDate,
      sub.archived,
      sub.notificationsEnabled,
      sub.reminderLeadDays,
      sub.customReminderDate,
      sub.reminderTime,
      sub.chargeReminderEnabled,
      sub.calendarTime,
      sub.calendarDuration,
      sub.canceled,
      sub.notificationId,
      sub.chargeNotificationId,
      sub.calendarEventId,
    ]
  );
}

export function updateLocalNotificationIds(
  id: string,
  notificationId: string | null,
  chargeNotificationId: string | null
): void {
  db.runSync(
    'UPDATE subscriptions SET notificationId = ?, chargeNotificationId = ? WHERE id = ?;',
    [notificationId, chargeNotificationId, id]
  );
}

export function deleteLocalSubscription(id: string): void {
  db.runSync('DELETE FROM subscriptions WHERE id = ?;', [id]);
}

export function addPendingDelete(userId: string, id: string): void {
  db.runSync(
    'INSERT OR REPLACE INTO pending_deletes (id, userId, deletedAt) VALUES (?, ?, ?);',
    [id, userId, Date.now()]
  );
}

export function getPendingDeleteIds(userId: string): string[] {
  return db
    .getAllSync<{ id: string }>('SELECT id FROM pending_deletes WHERE userId = ?;', [userId])
    .map((row) => row.id);
}

export function removePendingDelete(id: string): void {
  db.runSync('DELETE FROM pending_deletes WHERE id = ?;', [id]);
}

export function clearLocalSubscriptionsForUser(userId: string): void {
  db.runSync('DELETE FROM subscriptions WHERE userId = ?;', [userId]);
  db.runSync('DELETE FROM user_settings WHERE userId = ?;', [userId]);
  db.runSync('DELETE FROM pending_deletes WHERE userId = ?;', [userId]);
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
