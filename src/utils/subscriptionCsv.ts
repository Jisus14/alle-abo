// Build a CSV export of all subscriptions; leave cancel fields blank for tracker-only subs.

import type { Subscription } from '../types/subscription';
import { formatLocalYMD, hasCancellationTracking } from './subscriptionMath';

function escapeCsvField(value: string | null | undefined): string {
  if (!value) return '';
  return `"${value.replace(/"/g, '""')}"`;
}

export function buildCsvExportFilename(now: Date = new Date()): string {
  return `alle-abo-export-${formatLocalYMD(now)}.csv`;
}

// Prepend UTF-8 BOM so Excel and Numbers open € and umlauts cleanly
export function buildCsvFileContent(subscriptions: Subscription[]): string {
  return `\uFEFF${buildSubscriptionsCsv(subscriptions)}`;
}

export function buildSubscriptionsCsv(subscriptions: Subscription[]): string {
  const header =
    'Name,Category,Price_EUR,Cycle,NextBillingDate,RenewalDate,MinTermMonths,TrackCancellation,NoticeDays,IsTrial,TrialEndDate,ReminderLeadDays,ReminderTime,ChargeReminder,ContractEndDate,CancelUrl,Notes,Status';
  const lines = subscriptions.map((subscription) => {
    const status = subscription.archived
      ? 'Archived'
      : subscription.canceled
        ? 'Canceled'
        : 'Active';
    const tracking = hasCancellationTracking(subscription);
    return [
      escapeCsvField(subscription.name),
      subscription.category,
      subscription.price.toFixed(2),
      subscription.cycle,
      subscription.nextBillingDate,
      tracking ? subscription.renewalDate : '',
      subscription.minTermMonths ?? '',
      tracking ? 'Yes' : 'No',
      tracking ? subscription.noticeDays : '',
      subscription.isTrial ? 'Yes' : 'No',
      subscription.trialEndDate ?? '',
      tracking ? subscription.reminderLeadDays : '',
      tracking ? subscription.reminderTime : '',
      subscription.chargeReminderEnabled ? 'Yes' : 'No',
      subscription.contractEndDate ?? '',
      escapeCsvField(subscription.cancelUrl),
      escapeCsvField(subscription.notes),
      status,
    ].join(',');
  });
  return [header, ...lines].join('\n');
}
