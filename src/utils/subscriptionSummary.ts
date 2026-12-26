// Group, filter, and sort subscriptions into Active/Canceled/Archive views and calculate cost totals.

import { SUBSCRIPTION_CATEGORIES } from '../constants/categories';
import type { Subscription, SubscriptionCategory } from '../types/subscription';
import {
  getEffectiveDeadlineYMD,
  getMonthlyCost,
  hasCancellationTracking,
} from './subscriptionMath';

export type SortOption = 'deadline' | 'nextBilling' | 'priceDesc' | 'priceAsc' | 'name';
export type CategoryFilter = 'all' | SubscriptionCategory;

export interface SummaryFilterOptions {
  categoryFilter?: CategoryFilter;
  sortBy?: SortOption;
}

export interface SubscriptionSection {
  title: string;
  data: Subscription[];
}

export interface CategoryBreakdownItem {
  category: SubscriptionCategory;
  label: string;
  accentColor: string;
  monthlyTotal: number;
  percentage: number;
  count: number;
}

export interface DashboardSummary {
  totalMonthly: number;
  totalYearly: number;
  activeTrialCount: number;
  trialPotentialMonthly: number;
  archivedCount: number;
  archivedSubs: Subscription[];
  sections: SubscriptionSection[];
}

function compareBySortOption(a: Subscription, b: Subscription, sortBy: SortOption): number {
  switch (sortBy) {
    case 'deadline': {
      const aTracked = hasCancellationTracking(a);
      const bTracked = hasCancellationTracking(b);
      if (aTracked !== bTracked) return aTracked ? -1 : 1;
      if (aTracked && bTracked) {
        const cmp = getEffectiveDeadlineYMD(a).localeCompare(getEffectiveDeadlineYMD(b));
        if (cmp !== 0) return cmp;
      }
      return a.nextBillingDate.localeCompare(b.nextBillingDate) || a.name.localeCompare(b.name);
    }
    case 'nextBilling':
      return a.nextBillingDate.localeCompare(b.nextBillingDate) || a.name.localeCompare(b.name);
    case 'priceDesc':
      return (
        getMonthlyCost(b.price, b.cycle) - getMonthlyCost(a.price, a.cycle) ||
        a.name.localeCompare(b.name)
      );
    case 'priceAsc':
      return (
        getMonthlyCost(a.price, a.cycle) - getMonthlyCost(b.price, b.cycle) ||
        a.name.localeCompare(b.name)
      );
    case 'name':
      return a.name.localeCompare(b.name);
  }
}

export function summarizeSubscriptions(
  subscriptions: Subscription[],
  options: SummaryFilterOptions = {}
): DashboardSummary {
  const categoryFilter: CategoryFilter = options.categoryFilter ?? 'all';
  const sortBy: SortOption = options.sortBy ?? 'deadline';

  const nonArchived = subscriptions.filter((item) => item.archived === 0);
  const allArchived = subscriptions.filter((item) => item.archived === 1);

  const allActiveSubs = nonArchived.filter((item) => item.canceled === 0);
  // Keep active free trials out of current monthly spend and track their potential cost separately
  const activePaidSubs = allActiveSubs.filter((item) => item.isTrial === 0);
  const activeTrialSubs = allActiveSubs.filter((item) => item.isTrial === 1);

  const totalMonthly = activePaidSubs.reduce(
    (sum, item) => sum + getMonthlyCost(item.price, item.cycle),
    0
  );
  const totalYearly = totalMonthly * 12;
  const trialPotentialMonthly = activeTrialSubs.reduce(
    (sum, item) => sum + getMonthlyCost(item.price, item.cycle),
    0
  );

  const matchesCategory = (item: Subscription) =>
    categoryFilter === 'all' || item.category === categoryFilter;

  const visibleActive = allActiveSubs
    .filter(matchesCategory)
    .sort((a, b) => compareBySortOption(a, b, sortBy));
  const visibleCanceled = nonArchived
    .filter((item) => item.canceled === 1 && matchesCategory(item))
    .sort((a, b) => compareBySortOption(a, b, sortBy));
  const archivedSubs = allArchived
    .filter(matchesCategory)
    .sort((a, b) =>
      (b.contractEndDate ?? b.renewalDate).localeCompare(a.contractEndDate ?? a.renewalDate)
    );

  const sections: SubscriptionSection[] = [
    ...(visibleActive.length > 0
      ? [{ title: `Active Subscriptions (${visibleActive.length})`, data: visibleActive }]
      : []),
    ...(visibleCanceled.length > 0
      ? [{ title: `Canceled (${visibleCanceled.length})`, data: visibleCanceled }]
      : []),
  ];

  return {
    totalMonthly,
    totalYearly,
    activeTrialCount: activeTrialSubs.length,
    trialPotentialMonthly,
    archivedCount: allArchived.length,
    archivedSubs,
    sections,
  };
}

// Compute normalized monthly spend per category across active paid subscriptions (FR-30)
export function computeCategoryBreakdown(subscriptions: Subscription[]): CategoryBreakdownItem[] {
  const activePaid = subscriptions.filter(
    (item) => item.archived === 0 && item.canceled === 0 && item.isTrial === 0
  );
  const grandTotal = activePaid.reduce(
    (sum, item) => sum + getMonthlyCost(item.price, item.cycle),
    0
  );

  const totals = new Map<SubscriptionCategory, { total: number; count: number }>();
  for (const sub of activePaid) {
    const entry = totals.get(sub.category) ?? { total: 0, count: 0 };
    entry.total += getMonthlyCost(sub.price, sub.cycle);
    entry.count += 1;
    totals.set(sub.category, entry);
  }

  return SUBSCRIPTION_CATEGORIES.map((meta) => {
    const entry = totals.get(meta.id) ?? { total: 0, count: 0 };
    return {
      category: meta.id,
      label: meta.label,
      accentColor: meta.accentColor,
      monthlyTotal: entry.total,
      percentage: grandTotal > 0 ? (entry.total / grandTotal) * 100 : 0,
      count: entry.count,
    };
  })
    .filter((row) => row.count > 0)
    .sort((a, b) => b.monthlyTotal - a.monthlyTotal);
}
