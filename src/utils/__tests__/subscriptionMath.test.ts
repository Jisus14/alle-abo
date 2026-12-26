// Unit tests for local date/deadline math, summary/sorting/archive, CSV export, and time wheel.

import type { Subscription } from '../../types/subscription';
import { KNOWN_PROVIDERS, filterProviderPresets } from '../../constants/providers';
import {
  buildMonthSubscriptionEvents,
  computeMonthBillingTotal,
} from '../calendarEvents';
import {
  addDaysYMD,
  advanceAnchoredCycleYMD,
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
  rollSubscriptionForward,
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
    billingAnchorDay: 20,
    renewalAnchorDay: 20,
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
  [
    'filterProviderPresets returns full list on empty query and filters by name or category (FR-28)',
    () => {
      assertEqual(filterProviderPresets('').length, KNOWN_PROVIDERS.length);
      assertEqual(filterProviderPresets('   ').length, KNOWN_PROVIDERS.length);
      const netflix = filterProviderPresets('netf');
      assertEqual(netflix.length, 1);
      assertEqual(netflix[0].name, 'Netflix');
      assertEqual(netflix[0].category, 'streaming');
      const mobile = filterProviderPresets('MOBILE');
      assertEqual(mobile.length, 4);
      assertEqual(mobile.every((p) => p.category === 'mobile'), true);
      assertEqual(filterProviderPresets('nonexistent-xyz').length, 0);
    },
  ],
  [
    'buildMonthSubscriptionEvents & computeMonthBillingTotal project monthly/weekly bills, deadlines, and trial ends while excluding canceled/archived subs (FR-29)',
    () => {
      const subs: Subscription[] = [
        makeSub({
          id: 'm1',
          name: 'Netflix',
          price: 15,
          cycle: 'monthly',
          nextBillingDate: '2026-12-20',
          renewalDate: '2026-12-20',
          noticeDays: 10,
          trackCancellation: 1,
        }),
        makeSub({
          id: 'w1',
          name: 'WeeklyBox',
          price: 5,
          cycle: 'weekly',
          nextBillingDate: '2026-12-03',
          renewalDate: '2026-12-03',
          noticeDays: 0,
          trackCancellation: 0,
        }),
        makeSub({
          id: 't1',
          name: 'FreeTrial',
          price: 9.99,
          cycle: 'monthly',
          isTrial: 1,
          trialEndDate: '2026-12-25',
          renewalDate: '2026-12-25',
          noticeDays: 3,
        }),
        makeSub({
          id: 'c1',
          name: 'CanceledSub',
          price: 20,
          nextBillingDate: '2026-12-15',
          canceled: 1,
        }),
        makeSub({
          id: 'a1',
          name: 'ArchivedSub',
          price: 30,
          nextBillingDate: '2026-12-12',
          canceled: 1,
          archived: 1,
        }),
      ];

      const events = buildMonthSubscriptionEvents(subs, 2026, 11); // December 2026
      // Monthly bill on Dec 20 + deadline on Dec 10
      const dec20 = events.get('2026-12-20') ?? [];
      assertEqual(dec20.length, 1);
      assertEqual(dec20[0].kind, 'billing');
      const dec10 = events.get('2026-12-10') ?? [];
      assertEqual(dec10.some((e) => e.subscription.id === 'm1' && e.kind === 'deadline'), true);
      // Weekly bills: Dec 3, 10, 17, 24, 31 (5 x €5 = €25)
      assertEqual(
        events.get('2026-12-31')?.some((e) => e.subscription.id === 'w1' && e.kind === 'billing'),
        true
      );
      // Trial end on Dec 25 + deadline on Dec 22
      assertEqual(
        events.get('2026-12-25')?.some((e) => e.subscription.id === 't1' && e.kind === 'trialEnd'),
        true
      );
      assertEqual(
        events.get('2026-12-22')?.some((e) => e.subscription.id === 't1' && e.kind === 'deadline'),
        true
      );
      // Canceled & archived excluded
      assertEqual(events.get('2026-12-15'), undefined);
      assertEqual(events.get('2026-12-12'), undefined);
      // Total due: 15 (monthly) + 25 (5 weekly) + 9.99 (trial end) = 49.99
      assertEqual(Number(computeMonthBillingTotal(events).toFixed(2)), 49.99);
    },
  ],
  [
    'advanceAnchoredCycleYMD overflows short months to the 1st and restores saved anchor day',
    () => {
      // 30th across non-leap February: Jan 30 -> Mar 1 -> Mar 30 (does NOT skip March)
      assertEqual(advanceAnchoredCycleYMD('2026-01-30', 'monthly', 30), '2026-03-01');
      assertEqual(advanceAnchoredCycleYMD('2026-03-01', 'monthly', 30), '2026-03-30');
      assertEqual(advanceAnchoredCycleYMD('2026-03-30', 'monthly', 30), '2026-04-30');
      // 31st across Feb and Apr: Jan 31 -> Mar 1 -> Mar 31 -> May 1 -> May 31
      assertEqual(advanceAnchoredCycleYMD('2026-01-31', 'monthly', 31), '2026-03-01');
      assertEqual(advanceAnchoredCycleYMD('2026-03-01', 'monthly', 31), '2026-03-31');
      assertEqual(advanceAnchoredCycleYMD('2026-03-31', 'monthly', 31), '2026-05-01');
      assertEqual(advanceAnchoredCycleYMD('2026-05-01', 'monthly', 31), '2026-05-31');
      // Actual 1st-of-month anchor advances normally without treating Mar 1 as an overflow
      assertEqual(advanceAnchoredCycleYMD('2026-03-01', 'monthly', 1), '2026-04-01');
    },
  ],
  [
    'advanceAnchoredCycleYMD handles leap years for Feb 29 anchor day',
    () => {
      // Yearly Feb 29 overflows to Mar 1 in non-leap years and returns to Feb 29 in 2028
      assertEqual(advanceAnchoredCycleYMD('2024-02-29', 'yearly', 29), '2025-03-01');
      assertEqual(advanceAnchoredCycleYMD('2025-03-01', 'yearly', 29), '2026-03-01');
      assertEqual(advanceAnchoredCycleYMD('2026-03-01', 'yearly', 29), '2027-03-01');
      assertEqual(advanceAnchoredCycleYMD('2027-03-01', 'yearly', 29), '2028-02-29');
      // Monthly 29th lands on Feb 29 in leap year 2028, Mar 1 in non-leap 2026
      assertEqual(advanceAnchoredCycleYMD('2028-01-29', 'monthly', 29), '2028-02-29');
      assertEqual(advanceAnchoredCycleYMD('2026-01-29', 'monthly', 29), '2026-03-01');
    },
  ],
  [
    'rollSubscriptionForward auto-advances past recurring billing & deadline dates and leaves trials/canceled/archived untouched',
    () => {
      const today = new Date(2026, 11, 26, 12, 0, 0); // 2026-12-26
      // Past 12.12 deadline rolls forward to 2027-01-12 while keeping anchorDay 12
      const pastTracked = makeSub({
        id: 'r1',
        cycle: 'monthly',
        nextBillingDate: '2026-12-12',
        renewalDate: '2026-12-12',
        billingAnchorDay: 12,
        renewalAnchorDay: 12,
        noticeDays: 0,
        trackCancellation: 1,
        customReminderDate: '2026-12-05',
      });
      const rolledTracked = rollSubscriptionForward(pastTracked, today);
      assertEqual(rolledTracked.changed, true);
      assertEqual(rolledTracked.subscription.nextBillingDate, '2027-01-12');
      assertEqual(rolledTracked.subscription.renewalDate, '2027-01-12');
      assertEqual(rolledTracked.subscription.billingAnchorDay, 12);
      assertEqual(rolledTracked.subscription.customReminderDate, null);

      // Tracked sub whose renewal is still in the future (2027-01-05) but notice deadline (2026-12-22) passed rolls to 2027-02-05
      const pastNotice = makeSub({
        id: 'r2',
        cycle: 'monthly',
        nextBillingDate: '2027-01-05',
        renewalDate: '2027-01-05',
        billingAnchorDay: 5,
        renewalAnchorDay: 5,
        noticeDays: 14,
        trackCancellation: 1,
      });
      const rolledNotice = rollSubscriptionForward(pastNotice, today);
      assertEqual(rolledNotice.changed, true);
      assertEqual(rolledNotice.subscription.nextBillingDate, '2027-01-05');
      assertEqual(rolledNotice.subscription.renewalDate, '2027-02-05');

      // Free trial, canceled, and archived subs never auto-roll
      const trial = makeSub({ id: 't', isTrial: 1, trialEndDate: '2026-12-10', renewalDate: '2026-12-10', nextBillingDate: '2026-12-10' });
      const canceled = makeSub({ id: 'c', canceled: 1, nextBillingDate: '2026-12-10', renewalDate: '2026-12-10' });
      const archived = makeSub({ id: 'a', canceled: 1, archived: 1, nextBillingDate: '2026-12-10', renewalDate: '2026-12-10' });
      assertEqual(rollSubscriptionForward(trial, today).changed, false);
      assertEqual(rollSubscriptionForward(canceled, today).changed, false);
      assertEqual(rollSubscriptionForward(archived, today).changed, false);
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
