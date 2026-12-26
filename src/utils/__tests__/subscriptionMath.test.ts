// Unit tests for local date/deadline math, summary/sorting/archive, CSV export, and time wheel.

import type { Subscription } from '../../types/subscription';
import {
  addDaysYMD,
  computeChargeReminderDateTime,
  computeReminderDateTime,
  daysUntil,
  formatHHMM,
  formatLocalYMD,
  getDeadlineDate,
  getDefaultReminderYMD,
  getEffectiveDeadlineYMD,
  getMonthlyCost,
  hasCancellationTracking,
  isValidYMD,
  parseHHMM,
  parseLocalDateTime,
  sanitizeExternalUrl,
  shiftYMD,
  shouldAutoArchive,
} from '../subscriptionMath';
import {
  buildCsvExportFilename,
  buildCsvFileContent,
  buildSubscriptionsCsv,
} from '../subscriptionCsv';
import {
  computeCategoryBreakdown,
  summarizeSubscriptions,
} from '../subscriptionSummary';
import {
  WHEEL_ITEM_HEIGHT,
  buildLoopedWheelData,
  getCenteredWheelIndex,
  getMiddleCycleIndex,
  getNearestWheelIndex,
  getPreviewWheelValues,
  getWheelCycleCount,
  shouldRecenterWheelIndex,
  wrapWheelValue,
} from '../timeWheel';

function assertEqual<T>(actual: T, expected: T, message?: string): void {
  if (actual !== expected) {
    throw new Error(
      `${message ? `${message}: ` : ''}expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
}

function assertDeepEqual<T>(actual: T, expected: T, message?: string): void {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) {
    throw new Error(`${message ? `${message}: ` : ''}expected ${b}, got ${a}`);
  }
}

function makeSub(overrides: Partial<Subscription> = {}): Subscription {
  return {
    id: '1',
    userId: 'u1',
    name: 'Netflix',
    price: 15,
    cycle: 'monthly',
    category: 'streaming',
    nextBillingDate: '2026-12-20',
    renewalDate: '2026-12-20',
    minTermMonths: null,
    noticeDays: 14,
    trackCancellation: 1,
    isTrial: 0,
    trialEndDate: null,
    cancelUrl: null,
    notes: null,
    contractEndDate: null,
    archived: 0,
    notificationsEnabled: 1,
    reminderLeadDays: 7,
    customReminderDate: null,
    reminderTime: '09:00',
    chargeReminderEnabled: 0,
    calendarTime: '09:00',
    calendarDuration: 60,
    canceled: 0,
    notificationId: null,
    chargeNotificationId: null,
    calendarEventId: null,
    ...overrides,
  };
}

const tests: [string, () => void][] = [
  [
    'formatLocalYMD & parseLocalDateTime preserve exact local date and time without UTC shift',
    () => {
      const dt = parseLocalDateTime('2026-12-15', '18:45');
      assertEqual(formatLocalYMD(dt), '2026-12-15');
      assertEqual(dt.getHours(), 18);
      assertEqual(dt.getMinutes(), 45);
      assertEqual(isValidYMD('2026-02-28'), true);
      assertEqual(isValidYMD('2026-02-30'), false);
    },
  ],
  [
    'shiftYMD safely clamps month-end dates and chains multi-year jumps',
    () => {
      assertEqual(shiftYMD('2026-01-31', { months: 1 }), '2026-02-28');
      assertEqual(shiftYMD('2024-02-29', { years: 1 }), '2025-02-28');
      assertEqual(shiftYMD('2026-11-30', { years: 1 }), '2027-11-30');
      assertEqual(shiftYMD('2026-11-30', { days: 14 }), '2026-12-14');
    },
  ],
  [
    'getMonthlyCost normalizes all billing cycles accurately (FR-11)',
    () => {
      assertEqual(getMonthlyCost(12, 'monthly'), 12);
      assertEqual(getMonthlyCost(120, 'yearly'), 10);
      assertEqual(getMonthlyCost(30, 'quarterly'), 10);
      assertEqual(Number(getMonthlyCost(3, 'weekly').toFixed(2)), 13);
    },
  ],
  [
    'getDeadlineDate & getEffectiveDeadlineYMD compute deadlines for regular & trial subs (FR-08, FR-12)',
    () => {
      const deadline = getDeadlineDate('2026-12-20', 14, '19:30');
      assertEqual(formatLocalYMD(deadline), '2026-12-06');
      assertEqual(deadline.getHours(), 19);
      assertEqual(deadline.getMinutes(), 30);

      assertEqual(
        getEffectiveDeadlineYMD({
          isTrial: 0,
          trialEndDate: null,
          renewalDate: '2026-12-20',
          noticeDays: 14,
        }),
        '2026-12-06'
      );

      assertEqual(
        getEffectiveDeadlineYMD({
          isTrial: 1,
          trialEndDate: '2026-12-10',
          renewalDate: '2026-12-10',
          noticeDays: 0,
        }),
        '2026-12-10'
      );
    },
  ],
  [
    'computeReminderDateTime handles lead-day presets (FR-13, FR-14, FR-24) and custom overrides',
    () => {
      const regularSub = {
        isTrial: 0,
        trialEndDate: null,
        renewalDate: '2026-12-20',
        noticeDays: 14,
        customReminderDate: null,
        reminderTime: '18:15',
      };
      assertEqual(getDefaultReminderYMD(regularSub), '2026-11-29');
      assertEqual(getDefaultReminderYMD({ ...regularSub, reminderLeadDays: 14 }), '2026-11-22');
      assertEqual(getDefaultReminderYMD({ ...regularSub, reminderLeadDays: 1 }), '2026-12-05');

      const regDt = computeReminderDateTime(regularSub, '09:00');
      assertEqual(formatLocalYMD(regDt), '2026-11-29');
      assertEqual(regDt.getHours(), 18);
      assertEqual(regDt.getMinutes(), 15);

      const trialSub = {
        isTrial: 1,
        trialEndDate: '2026-12-15',
        renewalDate: '2026-12-15',
        noticeDays: 0,
        customReminderDate: null,
        reminderTime: '08:30',
      };
      assertEqual(getDefaultReminderYMD(trialSub), '2026-12-12');
      const trialDt = computeReminderDateTime(trialSub, '09:00');
      assertEqual(formatLocalYMD(trialDt), '2026-12-12');
      assertEqual(trialDt.getHours(), 8);
      assertEqual(trialDt.getMinutes(), 30);

      const customDt = computeReminderDateTime(
        { ...trialSub, customReminderDate: '2026-12-14', reminderTime: '20:05' },
        '09:00'
      );
      assertEqual(formatLocalYMD(customDt), '2026-12-14');
      assertEqual(customDt.getHours(), 20);
      assertEqual(customDt.getMinutes(), 5);
    },
  ],
  [
    'computeChargeReminderDateTime schedules 2 days before next billing date (FR-25)',
    () => {
      const dt = computeChargeReminderDateTime(
        { nextBillingDate: '2026-12-20', reminderTime: '10:30' },
        '09:00'
      );
      assertEqual(formatLocalYMD(dt), '2026-12-18');
      assertEqual(dt.getHours(), 10);
      assertEqual(dt.getMinutes(), 30);
    },
  ],
  [
    'shouldAutoArchive only archives canceled subs whose contractEndDate has passed (FR-21b)',
    () => {
      const today = new Date(2026, 11, 26, 12, 0, 0);
      assertEqual(
        shouldAutoArchive({ canceled: 1, archived: 0, contractEndDate: '2026-12-26' }, today),
        true
      );
      assertEqual(
        shouldAutoArchive({ canceled: 1, archived: 0, contractEndDate: '2026-12-27' }, today),
        false
      );
      assertEqual(
        shouldAutoArchive({ canceled: 1, archived: 0, contractEndDate: null }, today),
        false
      );
      assertEqual(
        shouldAutoArchive({ canceled: 0, archived: 0, contractEndDate: '2026-12-20' }, today),
        false
      );
      assertEqual(
        shouldAutoArchive({ canceled: 1, archived: 1, contractEndDate: '2026-12-20' }, today),
        false
      );
    },
  ],
  [
    'sanitizeExternalUrl allows http/https links and rejects unsafe schemes (FR-20)',
    () => {
      assertEqual(sanitizeExternalUrl(''), null);
      assertEqual(sanitizeExternalUrl('https://netflix.com/cancel'), 'https://netflix.com/cancel');
      assertEqual(sanitizeExternalUrl('spotify.com/account'), 'https://spotify.com/account');
      assertEqual(sanitizeExternalUrl('javascript:alert(1)'), undefined);
      assertEqual(sanitizeExternalUrl('file:///etc/passwd'), undefined);
      assertEqual(sanitizeExternalUrl('not a url'), undefined);
    },
  ],
  [
    'daysUntil counts exact local calendar days',
    () => {
      const ref = new Date(2026, 10, 30, 22, 45, 0);
      assertEqual(daysUntil('2026-11-30', ref), 0);
      assertEqual(daysUntil('2026-12-01', ref), 1);
      assertEqual(daysUntil(addDaysYMD('2026-11-30', 14), ref), 14);
      assertEqual(daysUntil('2026-11-28', ref), -2);
    },
  ],
  [
    'parseHHMM and formatHHMM normalize times safely',
    () => {
      assertDeepEqual(parseHHMM('7:05'), { hours: 7, minutes: 5 });
      assertDeepEqual(parseHHMM('invalid', '10:30'), { hours: 10, minutes: 30 });
      assertEqual(formatHHMM(24, 60), '00:00');
      assertEqual(formatHHMM(9, 5), '09:05');
    },
  ],
  [
    'hasCancellationTracking distinguishes tracker-only subs from deadline & trial subs',
    () => {
      assertEqual(hasCancellationTracking({ isTrial: 0, trackCancellation: 0 }), false);
      assertEqual(hasCancellationTracking({ isTrial: 0, trackCancellation: 1 }), true);
      assertEqual(hasCancellationTracking({ isTrial: 1, trackCancellation: 0 }), true);
    },
  ],
  [
    'summarizeSubscriptions & computeCategoryBreakdown filter, sort, separate archives, and sum totals (FR-11, FR-21b, FR-23, FR-30)',
    () => {
      const subs: Subscription[] = [
        makeSub({ id: 'a', name: 'Spotify', price: 10, category: 'music', renewalDate: '2027-01-20', noticeDays: 7 }),
        makeSub({ id: 'b', name: 'McFIT', price: 30, category: 'fitness', renewalDate: '2027-01-10', noticeDays: 14 }),
        makeSub({ id: 'c', name: 'OldGym', price: 40, category: 'fitness', canceled: 1, archived: 1, contractEndDate: '2026-12-01' }),
        makeSub({ id: 'd', name: 'AppleTV', price: 9.99, category: 'streaming', isTrial: 1, trialEndDate: '2027-01-05' }),
      ];

      const summary = summarizeSubscriptions(subs, { sortBy: 'priceDesc' });
      assertEqual(summary.totalMonthly, 40);
      assertEqual(summary.totalYearly, 480);
      assertEqual(summary.activeTrialCount, 1);
      assertEqual(summary.archivedCount, 1);
      assertEqual(summary.sections[0].data[0].name, 'McFIT');

      const filtered = summarizeSubscriptions(subs, { categoryFilter: 'music' });
      assertEqual(filtered.sections.length, 1);
      assertEqual(filtered.sections[0].data.length, 1);
      assertEqual(filtered.sections[0].data[0].name, 'Spotify');

      const breakdown = computeCategoryBreakdown(subs);
      assertEqual(breakdown.length, 2);
      assertEqual(breakdown[0].category, 'fitness');
      assertEqual(breakdown[0].monthlyTotal, 30);
      assertEqual(breakdown[0].percentage, 75);
      assertEqual(breakdown[1].category, 'music');
      assertEqual(breakdown[1].percentage, 25);
    },
  ],
  [
    'timeWheel helpers loop hours and minutes cleanly around the middle cycle',
    () => {
      const hours = buildLoopedWheelData(24);
      const minutes = buildLoopedWheelData(60);
      assertEqual(hours.length, 24 * getWheelCycleCount(24));
      assertEqual(minutes.length, 60 * getWheelCycleCount(60));
      assertEqual(wrapWheelValue(-1, 24), 23);
      assertEqual(wrapWheelValue(24, 24), 0);
      assertEqual(wrapWheelValue(61, 60), 1);
      assertEqual(getCenteredWheelIndex(9, 24), getMiddleCycleIndex(24) * 24 + 9);
      assertEqual(getCenteredWheelIndex(30, 60), getMiddleCycleIndex(60) * 60 + 30);
      assertEqual(getNearestWheelIndex(-10, 120), 0);
      assertEqual(getNearestWheelIndex(9 * WHEEL_ITEM_HEIGHT + 10, 120), 9);
      assertEqual(getNearestWheelIndex(999999, 120), 119);
      assertEqual(shouldRecenterWheelIndex(getCenteredWheelIndex(9, 24), 24), false);
      assertEqual(shouldRecenterWheelIndex(10, 24), true);
      assertEqual(shouldRecenterWheelIndex(hours.length - 10, 24), true);
      assertDeepEqual(getPreviewWheelValues(0, 24), [22, 23, 0, 1, 2]);
      assertDeepEqual(getPreviewWheelValues(59, 60), [57, 58, 59, 0, 1]);
    },
  ],
  [
    'CSV export builds dated filename, UTF-8 BOM file content, and escaped rows',
    () => {
      assertEqual(buildCsvExportFilename(new Date(2026, 11, 12)), 'alle-abo-export-2026-12-12.csv');
      const csv = buildSubscriptionsCsv([
        makeSub({
          name: 'Netflix "4K"',
          price: 17.99,
          category: 'streaming',
          nextBillingDate: '2026-12-20',
          renewalDate: '2026-12-20',
          noticeDays: 0,
          trackCancellation: 0,
          notificationsEnabled: 0,
          cancelUrl: 'https://netflix.com/cancel',
          notes: 'ID 42',
        }),
      ]);
      const lines = csv.split('\n');
      assertEqual(lines.length, 2);
      assertEqual(
        lines[1],
        '"Netflix ""4K""",streaming,17.99,monthly,2026-12-20,,,No,,No,,,,No,,"https://netflix.com/cancel","ID 42",Active'
      );
      assertEqual(buildCsvFileContent([]).startsWith('\uFEFFName,Category,Price_EUR'), true);
    },
  ],
];

let passed = 0;
for (const [name, fn] of tests) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}
console.log(`\n${passed}/${tests.length} tests passed.`);
