// Pure date, cost, deadline, auto-archive, URL, and reminder math in local timezone.

import type { Cycle, ReminderLeadDays, Subscription } from '../types/subscription';
import { normalizeHHMM } from '../types/subscription';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalYMD(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isValidYMD(ymd: string | null | undefined): ymd is string {
  if (!ymd || typeof ymd !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  return d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day;
}

export function parseHHMM(
  hhmm: string | null | undefined,
  fallback = '09:00'
): { hours: number; minutes: number } {
  const normalized = normalizeHHMM(hhmm, fallback);
  const [h, m] = normalized.split(':').map(Number);
  return { hours: h, minutes: m };
}

export function formatHHMM(hours: number, minutes: number): string {
  const clampedH = ((Math.floor(hours) % 24) + 24) % 24;
  const clampedM = ((Math.floor(minutes) % 60) + 60) % 60;
  return `${pad(clampedH)}:${pad(clampedM)}`;
}

export function parseLocalDateTime(ymd: string, hhmm = '00:00'): Date {
  if (!isValidYMD(ymd)) return new Date(NaN);
  const [year, month, day] = ymd.split('-').map(Number);
  const { hours, minutes } = parseHHMM(hhmm, '00:00');
  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

export function addDaysYMD(ymd: string, deltaDays: number): string {
  const d = parseLocalDateTime(ymd, '12:00');
  if (isNaN(d.getTime())) return ymd;
  d.setDate(d.getDate() + deltaDays);
  return formatLocalYMD(d);
}

// Clamps month-end days safely (e.g. Jan 31 + 1m -> Feb 28) instead of overflowing
export function shiftYMD(
  ymd: string,
  offset: { days?: number; months?: number; years?: number }
): string {
  if (!isValidYMD(ymd)) return ymd;
  const [origYear, origMonth, origDay] = ymd.split('-').map(Number);

  let targetYear = origYear + (offset.years ?? 0);
  let targetMonthIndex = origMonth - 1 + (offset.months ?? 0);

  const normalizedMonthDate = new Date(targetYear, targetMonthIndex, 1);
  targetYear = normalizedMonthDate.getFullYear();
  targetMonthIndex = normalizedMonthDate.getMonth();

  const lastDayOfTargetMonth = new Date(targetYear, targetMonthIndex + 1, 0).getDate();
  const clampedDay = Math.min(origDay, lastDayOfTargetMonth);

  const result = new Date(targetYear, targetMonthIndex, clampedDay, 12, 0, 0, 0);
  if (offset.days) {
    result.setDate(result.getDate() + offset.days);
  }
  return formatLocalYMD(result);
}

export function defaultRenewalDate(now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
  return formatLocalYMD(d);
}

export function defaultTrialEndDate(now: Date = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14);
  return formatLocalYMD(d);
}

export function getMonthlyCost(price: number, cycle: Cycle): number {
  switch (cycle) {
    case 'weekly':
      return (price * 52) / 12;
    case 'monthly':
      return price;
    case 'quarterly':
      return price / 3;
    case 'yearly':
      return price / 12;
  }
}

export function getDeadlineDate(
  renewalDate: string,
  noticeDays: number,
  hhmm = '09:00'
): Date {
  const deadlineYMD = addDaysYMD(renewalDate, -(noticeDays || 0));
  return parseLocalDateTime(deadlineYMD, hhmm);
}

export function hasCancellationTracking(
  sub: Pick<Subscription, 'isTrial' | 'trackCancellation'>
): boolean {
  return sub.isTrial === 1 || sub.trackCancellation === 1;
}

export function getEffectiveDeadlineYMD(
  sub: Pick<Subscription, 'isTrial' | 'trialEndDate' | 'renewalDate' | 'noticeDays'>
): string {
  const baseDate = sub.isTrial === 1 && sub.trialEndDate ? sub.trialEndDate : sub.renewalDate;
  return addDaysYMD(baseDate, -(sub.noticeDays || 0));
}

export function getDefaultReminderYMD(
  sub: Pick<Subscription, 'isTrial' | 'trialEndDate' | 'renewalDate' | 'noticeDays'> & {
    reminderLeadDays?: ReminderLeadDays;
  }
): string {
  if (sub.isTrial === 1 && sub.trialEndDate) {
    const leadDays = sub.reminderLeadDays ?? 3;
    return addDaysYMD(sub.trialEndDate, -leadDays);
  }
  const leadDays = sub.reminderLeadDays ?? 7;
  return addDaysYMD(getEffectiveDeadlineYMD(sub), -leadDays);
}

export function computeReminderDateTime(
  sub: Pick<
    Subscription,
    | 'isTrial'
    | 'trialEndDate'
    | 'renewalDate'
    | 'noticeDays'
    | 'customReminderDate'
    | 'reminderTime'
  > & { reminderLeadDays?: ReminderLeadDays },
  defaultReminderTime = '09:00'
): Date {
  const targetYMD =
    sub.customReminderDate && isValidYMD(sub.customReminderDate)
      ? sub.customReminderDate
      : getDefaultReminderYMD(sub);
  const time = normalizeHHMM(sub.reminderTime, defaultReminderTime);
  return parseLocalDateTime(targetYMD, time);
}

// FR-25: 2 days before the next regular billing date at the configured reminder time
export function computeChargeReminderDateTime(
  sub: Pick<Subscription, 'nextBillingDate' | 'reminderTime'>,
  defaultReminderTime = '09:00'
): Date {
  const targetYMD = addDaysYMD(sub.nextBillingDate, -2);
  const time = normalizeHHMM(sub.reminderTime, defaultReminderTime);
  return parseLocalDateTime(targetYMD, time);
}

// FR-21b: Move canceled subscriptions into Archive once their recorded contract end date passes
export function shouldAutoArchive(
  sub: Pick<Subscription, 'canceled' | 'archived' | 'contractEndDate'>,
  now: Date = new Date()
): boolean {
  if (sub.canceled !== 1 || sub.archived === 1) return false;
  if (!isValidYMD(sub.contractEndDate)) return false;
  return sub.contractEndDate <= formatLocalYMD(now);
}

// Validate external cancellation links; returns null if empty, undefined if unsafe/invalid
export function sanitizeExternalUrl(raw: string | null | undefined): string | null | undefined {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (/\s/.test(trimmed)) return undefined;

  const hasExplicitScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasExplicitScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function daysUntil(target: string | Date, now: Date = new Date()): number {
  const targetDate =
    typeof target === 'string'
      ? parseLocalDateTime(target, '00:00')
      : new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((targetDate.getTime() - todayMidnight.getTime()) / msPerDay);
}

export function mapFirebaseError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/invalid-email')) return 'Please enter a valid email address.';
  if (msg.includes('auth/email-already-in-use')) return 'An account with this email already exists.';
  if (msg.includes('auth/weak-password')) return 'Password must be at least 6 characters long.';
  if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
    return 'Incorrect email or password.';
  }
  if (msg.includes('auth/too-many-requests')) return 'Too many attempts. Try again later.';
  return msg;
}
