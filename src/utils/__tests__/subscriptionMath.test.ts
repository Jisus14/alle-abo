// Unit tests for local date/deadline math and time wheel wrapping.

import {
  addDaysYMD,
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
  shiftYMD,
} from '../subscriptionMath';
import {
  buildCsvExportFilename,
  buildCsvFileContent,
  buildSubscriptionsCsv,
} from '../subscriptionCsv';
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
    'getMonthlyCost normalizes all billing cycles accurately (FR-16)',
    () => {
      assertEqual(getMonthlyCost(12, 'monthly'), 12);
      assertEqual(getMonthlyCost(120, 'yearly'), 10);
      assertEqual(getMonthlyCost(30, 'quarterly'), 10);
      assertEqual(Number(getMonthlyCost(3, 'weekly').toFixed(2)), 13);
    },
  ],
  [
    'getDeadlineDate & getEffectiveDeadlineYMD compute deadlines for regular & trial subs (FR-09, FR-21)',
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
    'computeReminderDateTime handles 7d default (FR-22), 3d trial default (FR-23), and custom overrides',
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
        {
          id: '1',
          userId: 'u1',
          name: 'Netflix "4K"',
          price: 17.99,
          cycle: 'monthly',
          nextBillingDate: '2026-12-20',
          renewalDate: '2026-12-20',
          minTermMonths: null,
          noticeDays: 0,
          trackCancellation: 0,
          isTrial: 0,
          trialEndDate: null,
          notificationsEnabled: 0,
          customReminderDate: null,
          reminderTime: '09:00',
          calendarTime: '09:00',
          calendarDuration: 30,
          canceled: 0,
          notificationId: null,
          calendarEventId: null,
        },
      ]);
      const lines = csv.split('\n');
      assertEqual(lines.length, 2);
      assertEqual(lines[1], '"Netflix ""4K""",17.99,monthly,2026-12-20,,,No,,No,,,Active');
      assertEqual(buildCsvFileContent([]).startsWith('\uFEFFName,Price_EUR'), true);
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
