// Timezone-safe local date helpers plus cost and reminder deadline math.

import type { Cycle, Subscription } from '../types/subscription';
import { normalizeHHMM } from '../types/subscription';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalYMD(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Reject rollover dates like Feb 30 by checking the constructed Date matches the input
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

// Parse YYYY-MM-DD in local time instead of Date.parse so UTC offsets don't shift the day
export function parseLocalDateTime(ymd: string, hhmm = '00:00'): Date {
  if (!isValidYMD(ymd)) return new Date(NaN);
  const [year, month, day] = ymd.split('-').map(Number);
  const { hours, minutes } = parseHHMM(hhmm, '00:00');
  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

// Anchor at local noon when adding days so DST changes don't skip or repeat a day
export function addDaysYMD(ymd: string, deltaDays: number): string {
  const d = parseLocalDateTime(ymd, '12:00');
  if (isNaN(d.getTime())) return ymd;
  d.setDate(d.getDate() + deltaDays);
  return formatLocalYMD(d);
}

// Shift a date by days/months/years and clamp month-end dates, e.g. Jan 31 + 1m -> Feb 28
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

// Convert any billing cycle to its monthly equivalent for the summary totals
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

// Free trials always track a deadline; paid subs only do when cancellation tracking is on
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

// 3 days before trial end, or 7 days before a regular cancellation deadline
export function getDefaultReminderYMD(
  sub: Pick<Subscription, 'isTrial' | 'trialEndDate' | 'renewalDate' | 'noticeDays'>
): string {
  if (sub.isTrial === 1 && sub.trialEndDate) {
    return addDaysYMD(sub.trialEndDate, -3);
  }
  return addDaysYMD(getEffectiveDeadlineYMD(sub), -7);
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
  >,
  defaultReminderTime = '09:00'
): Date {
  const targetYMD =
    sub.customReminderDate && isValidYMD(sub.customReminderDate)
      ? sub.customReminderDate
      : getDefaultReminderYMD(sub);
  const time = normalizeHHMM(sub.reminderTime, defaultReminderTime);
  return parseLocalDateTime(targetYMD, time);
}

// Compare calendar days at local midnight so time-of-day doesn't skew the countdown
export function daysUntil(target: string | Date, now: Date = new Date()): number {
  const targetDate =
    typeof target === 'string'
      ? parseLocalDateTime(target, '00:00')
      : new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((targetDate.getTime() - todayMidnight.getTime()) / msPerDay);
}

// Turn raw Firebase auth error codes into readable alert messages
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
