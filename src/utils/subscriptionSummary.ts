// Group subscriptions into Active/Canceled sections and calculate cost totals.

import type { Subscription } from '../types/subscription';
import { getMonthlyCost } from './subscriptionMath';

export interface SubscriptionSection {
  title: string;
  data: Subscription[];
}

export interface DashboardSummary {
  totalMonthly: number;
  totalYearly: number;
  activeTrialCount: number;
  trialPotentialMonthly: number;
  sections: SubscriptionSection[];
}

export function summarizeSubscriptions(subscriptions: Subscription[]): DashboardSummary {
  const activeSubs = subscriptions.filter((item) => item.canceled === 0);
  const canceledSubs = subscriptions.filter((item) => item.canceled === 1);
  // Keep active free trials out of current monthly spend and track their potential cost separately
  const activePaidSubs = activeSubs.filter((item) => item.isTrial === 0);
  const activeTrialSubs = activeSubs.filter((item) => item.isTrial === 1);

  const totalMonthly = activePaidSubs.reduce(
    (sum, item) => sum + getMonthlyCost(item.price, item.cycle),
    0
  );
  const totalYearly = totalMonthly * 12;
  const trialPotentialMonthly = activeTrialSubs.reduce(
    (sum, item) => sum + getMonthlyCost(item.price, item.cycle),
    0
  );

  const sections: SubscriptionSection[] = [
    ...(activeSubs.length > 0
      ? [{ title: `Active Subscriptions (${activeSubs.length})`, data: activeSubs }]
      : []),
    ...(canceledSubs.length > 0
      ? [{ title: `Canceled (${canceledSubs.length})`, data: canceledSubs }]
      : []),
  ];

  return {
    totalMonthly,
    totalYearly,
    activeTrialCount: activeTrialSubs.length,
    trialPotentialMonthly,
    sections,
  };
}
