// Native device calendar sync for creating, updating, and removing deadline events.

import { Alert, Platform } from 'react-native';
import * as Calendar from 'expo-calendar';
import type { CalendarDuration } from '../types/subscription';
import { addDaysYMD, parseLocalDateTime } from '../utils/subscriptionMath';

export interface CalendarEventInput {
  subName: string;
  subPrice: number;
  eventDateYMD: string;
  startTime: string;
  durationMins: CalendarDuration;
  isTrial: boolean;
  trialEndDate: string | null;
  renewalDate: string;
}

function buildEventPayload(input: CalendarEventInput) {
  const title = input.isTrial
    ? `Cancel ${input.subName} Free Trial (€${input.subPrice.toFixed(2)})`
    : `Cancel ${input.subName} (€${input.subPrice.toFixed(2)})`;

  const notes =
    input.isTrial && input.trialEndDate
      ? `Free trial ends and charges €${input.subPrice.toFixed(2)} on ${input.trialEndDate}. Added by Alle Abo.`
      : `Contract renews on ${input.renewalDate}. Added by Alle Abo.`;

  // All-day events span from local midnight to the next day's midnight
  if (input.durationMins === 0) {
    const startDate = parseLocalDateTime(input.eventDateYMD, '00:00');
    const endDate = parseLocalDateTime(addDaysYMD(input.eventDateYMD, 1), '00:00');
    return { title, startDate, endDate, allDay: true, notes };
  }

  const startDate = parseLocalDateTime(input.eventDateYMD, input.startTime);
  const endDate = new Date(startDate.getTime() + input.durationMins * 60 * 1000);
  return { title, startDate, endDate, allDay: false, notes };
}

// iOS exposes a default calendar directly; on Android pick the primary writable one
async function resolveTargetCalendar(): Promise<Calendar.ExpoCalendar | undefined> {
  if (Platform.OS === 'ios') {
    return Calendar.getDefaultCalendarSync();
  }
  const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  return (
    calendars.find((c) => c.allowsModifications && c.isPrimary) ??
    calendars.find((c) => c.allowsModifications)
  );
}

export async function upsertCalendarEvent(
  existingEventId: string | null,
  input: CalendarEventInput
): Promise<string | null> {
  try {
    const { status } = await Calendar.requestCalendarPermissions();
    if (status !== 'granted') {
      Alert.alert('Calendar skipped', 'Calendar permission was denied.');
      return null;
    }

    const payload = buildEventPayload(input);
    if (isNaN(payload.startDate.getTime()) || isNaN(payload.endDate.getTime())) {
      return existingEventId;
    }

    // Update in place when possible; fall through to create a new event if the user deleted it in their calendar app
    if (existingEventId) {
      try {
        const existing = await Calendar.ExpoCalendarEvent.get(existingEventId);
        await existing.update(payload);
        return existingEventId;
      } catch {}
    }

    const targetCalendar = await resolveTargetCalendar();
    if (!targetCalendar) {
      Alert.alert('No writable calendar', 'Could not find a local or Google calendar to write to.');
      return null;
    }

    const event = await targetCalendar.createEvent(payload);
    return event.id;
  } catch (err) {
    Alert.alert('Calendar Error', String(err));
    return existingEventId;
  }
}

export async function deleteCalendarEvent(eventId: string | null): Promise<void> {
  if (!eventId) return;
  try {
    const event = await Calendar.ExpoCalendarEvent.get(eventId);
    await event.delete();
  } catch {}
}
