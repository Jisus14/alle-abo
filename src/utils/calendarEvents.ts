// Pure monthly event projection for the in-app Calendar Overview modal (FR-29).

import type { Subscription } from '../types/subscription';
import {
  advanceAnchoredCycleYMD,
  formatLocalYMD,
  getEffectiveDeadlineYMD,
  hasCancellationTracking,
  isValidYMD,
} from './subscriptionMath';

export type CalendarEventKind = 'billing' | 'deadline' | 'trialEnd';

export interface CalendarDayEvent {
  key: string;
  subscription: Subscription;
  kind: CalendarEventKind;
  dateYMD: string;
  amount: number;
}

function getMonthBounds(year: number, monthIndex: number): { startYMD: string; endYMD: string } {
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 0);
  return { startYMD: formatLocalYMD(start), endYMD: formatLocalYMD(end) };
}

// Project regular billing dates from nextBillingDate forward into the requested month
// using the saved anchor day so short months/non-leap Febs overflow to the 1st (e.g. Mar 1)
function projectBillingDatesInMonth(
  sub: Subscription,
  startYMD: string,
  endYMD: string
): string[] {
  if (!isValidYMD(sub.nextBillingDate)) return [];
  if (sub.nextBillingDate > endYMD) return [];

  const dates: string[] = [];
  let cursor = sub.nextBillingDate;
  let guard = 0;

  while (cursor <= endYMD && guard < 120) {
    if (cursor >= startYMD) {
      dates.push(cursor);
    }
    const next = advanceAnchoredCycleYMD(cursor, sub.cycle, sub.billingAnchorDay);
    if (next <= cursor) break;
    cursor = next;
    guard += 1;
  }

  return dates;
}

function pushEvent(map: Map<string, CalendarDayEvent[]>, event: CalendarDayEvent): void {
  const existing = map.get(event.dateYMD) ?? [];
  existing.push(event);
  map.set(event.dateYMD, existing);
}

// Group all active billing dates, cancellation deadlines, and trial end dates for a given month
export function buildMonthSubscriptionEvents(
  subscriptions: Subscription[],
  year: number,
  monthIndex: number
): Map<string, CalendarDayEvent[]> {
  const { startYMD, endYMD } = getMonthBounds(year, monthIndex);
  const eventsByDay = new Map<string, CalendarDayEvent[]>();

  const activeSubs = subscriptions.filter((item) => item.archived === 0 && item.canceled === 0);

  for (const sub of activeSubs) {
    if (sub.isTrial === 1 && isValidYMD(sub.trialEndDate)) {
      if (sub.trialEndDate >= startYMD && sub.trialEndDate <= endYMD) {
        pushEvent(eventsByDay, {
          key: `${sub.id}-trial-${sub.trialEndDate}`,
          subscription: sub,
          kind: 'trialEnd',
          dateYMD: sub.trialEndDate,
          amount: sub.price,
        });
      }
      if (sub.noticeDays > 0) {
        const deadlineYMD = getEffectiveDeadlineYMD(sub);
        if (
          isValidYMD(deadlineYMD) &&
          deadlineYMD !== sub.trialEndDate &&
          deadlineYMD >= startYMD &&
          deadlineYMD <= endYMD
        ) {
          pushEvent(eventsByDay, {
            key: `${sub.id}-deadline-${deadlineYMD}`,
            subscription: sub,
            kind: 'deadline',
            dateYMD: deadlineYMD,
            amount: sub.price,
          });
        }
      }
      continue;
    }

    const billingDates = projectBillingDatesInMonth(sub, startYMD, endYMD);
    for (const dateYMD of billingDates) {
      pushEvent(eventsByDay, {
        key: `${sub.id}-billing-${dateYMD}`,
        subscription: sub,
        kind: 'billing',
        dateYMD,
        amount: sub.price,
      });
    }

    if (hasCancellationTracking(sub)) {
      const deadlineYMD = getEffectiveDeadlineYMD(sub);
      if (isValidYMD(deadlineYMD) && deadlineYMD >= startYMD && deadlineYMD <= endYMD) {
        pushEvent(eventsByDay, {
          key: `${sub.id}-deadline-${deadlineYMD}`,
          subscription: sub,
          kind: 'deadline',
          dateYMD: deadlineYMD,
          amount: sub.price,
        });
      }
    }
  }

  return eventsByDay;
}

export function computeMonthBillingTotal(eventsByDay: Map<string, CalendarDayEvent[]>): number {
  let total = 0;
  for (const events of eventsByDay.values()) {
    for (const event of events) {
      if (event.kind === 'billing' || event.kind === 'trialEnd') {
        total += event.amount;
      }
    }
  }
  return total;
}
