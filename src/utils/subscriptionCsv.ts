// Build a CSV export of all subscriptions; leave cancel fields blank for tracker-only subs.

import type { Subscription } from '../types/subscription';
import { formatLocalYMD, hasCancellationTracking } from './subscriptionMath';

export function buildCsvExportFilename(now: Date = new Date()): string {
  return `alle-abo-export-${formatLocalYMD(now)}.csv`;
}

// Prepend UTF-8 BOM so Excel and Numbers open € and umlauts cleanly
export function buildCsvFileContent(subscriptions: Subscription[]): string {
  return `\uFEFF${buildSubscriptionsCsv(subscriptions)}`;
}

export function buildSubscriptionsCsv(subscriptions: Subscription[]): string {
  const header =
    'Name,Price_EUR,Cycle,NextBillingDate,RenewalDate,MinTermMonths,TrackCancellation,NoticeDays,IsTrial,TrialEndDate,ReminderTime,Status';
  const lines = subscriptions.map((subscription) => {
    // Escape quotes inside subscription names so CSV columns stay intact
    const escapedName = `"${subscription.name.replace(/"/g, '""')}"`;
    const status = subscription.canceled ? 'Canceled' : 'Active';
    const tracking = hasCancellationTracking(subscription);
    return [
      escapedName,
      subscription.price.toFixed(2),
      subscription.cycle,
      subscription.nextBillingDate,
      tracking ? subscription.renewalDate : '',
      subscription.minTermMonths ?? '',
      tracking ? 'Yes' : 'No',
      tracking ? subscription.noticeDays : '',
      subscription.isTrial ? 'Yes' : 'No',
      subscription.trialEndDate ?? '',
      tracking ? subscription.reminderTime : '',
      status,
    ].join(',');
  });
  return [header, ...lines].join('\n');
}
