// Curated provider presets to prefill name, category, and cancellation URL when adding a sub (FR-28).

import type { SubscriptionCategory } from '../types/subscription';

export interface ProviderPreset {
  id: string;
  name: string;
  category: SubscriptionCategory;
  cancelUrl: string;
}

export const KNOWN_PROVIDERS: ProviderPreset[] = [
  { id: 'netflix', name: 'Netflix', category: 'streaming', cancelUrl: 'https://www.netflix.com/cancelplan' },
  { id: 'disney', name: 'Disney+', category: 'streaming', cancelUrl: 'https://www.disneyplus.com/account' },
  { id: 'prime', name: 'Amazon Prime', category: 'streaming', cancelUrl: 'https://www.amazon.de/mc' },
  { id: 'youtube', name: 'YouTube Premium', category: 'streaming', cancelUrl: 'https://www.youtube.com/paid_memberships' },
  { id: 'dazn', name: 'DAZN', category: 'streaming', cancelUrl: 'https://www.dazn.com/myaccount' },
  { id: 'spotify', name: 'Spotify', category: 'music', cancelUrl: 'https://www.spotify.com/account/overview/' },
  { id: 'apple-music', name: 'Apple Music', category: 'music', cancelUrl: 'https://apps.apple.com/account/subscriptions' },
  { id: 'mcfit', name: 'McFIT', category: 'fitness', cancelUrl: 'https://www.mcfit.com/at/selfservice' },
  { id: 'fitinn', name: 'FITINN', category: 'fitness', cancelUrl: 'https://fitinn.at/' },
  { id: 'john-reed', name: 'John Reed', category: 'fitness', cancelUrl: 'https://johnreed.fitness/' },
  { id: 'icloud', name: 'iCloud+', category: 'software', cancelUrl: 'https://apps.apple.com/account/subscriptions' },
  { id: 'microsoft-365', name: 'Microsoft 365', category: 'software', cancelUrl: 'https://account.microsoft.com/services' },
  { id: 'adobe', name: 'Adobe CC', category: 'software', cancelUrl: 'https://account.adobe.com/plans' },
  { id: 'chatgpt', name: 'ChatGPT Plus', category: 'software', cancelUrl: 'https://chatgpt.com/#settings/Subscription' },
  { id: 'der-standard', name: 'Der Standard', category: 'news', cancelUrl: 'https://abo.derstandard.at/' },
  { id: 'die-presse', name: 'Die Presse', category: 'news', cancelUrl: 'https://www.diepresse.com/abo' },
  { id: 'magenta', name: 'Magenta', category: 'mobile', cancelUrl: 'https://www.magenta.at/mein-magenta' },
  { id: 'a1', name: 'A1', category: 'mobile', cancelUrl: 'https://www.a1.net/mein-a1' },
  { id: 'drei', name: 'Drei', category: 'mobile', cancelUrl: 'https://www.drei.at/de/mein-drei/' },
  { id: 'spusu', name: 'spusu', category: 'mobile', cancelUrl: 'https://www.spusu.at/' },
];

export function filterProviderPresets(query: string): ProviderPreset[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return KNOWN_PROVIDERS;
  return KNOWN_PROVIDERS.filter(
    (item) =>
      item.name.toLowerCase().includes(normalized) ||
      item.category.toLowerCase().includes(normalized)
  );
}
