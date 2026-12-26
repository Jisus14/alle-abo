// Category definitions and high-contrast badge colors for FR-19, filtering, and statistics.

import type { SubscriptionCategory } from '../types/subscription';

export interface CategoryMeta {
  id: SubscriptionCategory;
  label: string;
  accentColor: string;
  badgeBg: string;
  badgeText: string;
}

export const SUBSCRIPTION_CATEGORIES: CategoryMeta[] = [
  {
    id: 'streaming',
    label: 'Streaming',
    accentColor: '#a855f7',
    badgeBg: '#3b0764',
    badgeText: '#f3e8ff',
  },
  {
    id: 'music',
    label: 'Music',
    accentColor: '#ec4899',
    badgeBg: '#500724',
    badgeText: '#fce7f3',
  },
  {
    id: 'fitness',
    label: 'Fitness',
    accentColor: '#22c55e',
    badgeBg: '#052e16',
    badgeText: '#dcfce7',
  },
  {
    id: 'news',
    label: 'News',
    accentColor: '#f59e0b',
    badgeBg: '#451a03',
    badgeText: '#fef3c7',
  },
  {
    id: 'software',
    label: 'Software',
    accentColor: '#38bdf8',
    badgeBg: '#082f49',
    badgeText: '#e0f2fe',
  },
  {
    id: 'mobile',
    label: 'Mobile',
    accentColor: '#14b8a6',
    badgeBg: '#042f2e',
    badgeText: '#ccfbf1',
  },
  {
    id: 'other',
    label: 'Other',
    accentColor: '#94a3b8',
    badgeBg: '#334155',
    badgeText: '#f1f5f9',
  },
];

const CATEGORY_MAP = new Map<SubscriptionCategory, CategoryMeta>(
  SUBSCRIPTION_CATEGORIES.map((item) => [item.id, item])
);

export function getCategoryMeta(category: SubscriptionCategory): CategoryMeta {
  return CATEGORY_MAP.get(category) ?? SUBSCRIPTION_CATEGORIES[SUBSCRIPTION_CATEGORIES.length - 1];
}
