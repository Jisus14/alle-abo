// Orchestrates subscription actions across SQLite, Firestore, notifications, and device calendar.

import * as Crypto from 'expo-crypto';
import type { User } from 'firebase/auth';
import type { Subscription, UserSettings } from '../types/subscription';
import type { SubscriptionFormValues } from '../utils/subscriptionFormHelpers';
import { getEffectiveDeadlineYMD, hasCancellationTracking } from '../utils/subscriptionMath';
import { deleteCalendarEvent, upsertCalendarEvent } from './calendar';
import {
  deleteAuthUser,
  deleteCloudSubscription,
  deleteCloudUserData,
  fetchCloudSubscriptions,
  fetchUserSettings,
  reauthenticateUser,
  saveUserSettings,
  upsertCloudSubscription,
} from './firebase';
import {
  clearLocalSubscriptionsForUser,
  deleteLocalSubscription,
  getLocalSubscriptions,
  saveLocalUserSettings,
  updateLocalNotificationId,
  upsertLocalSubscription,
} from './localDb';
import {
  cancelScheduledNotification,
  rescheduleAllNotifications,
  scheduleSubscriptionReminder,
} from './notifications';

// Pull cloud settings and subs while keeping device-local notification and calendar IDs intact
export async function syncUserDataFromCloud(
  userId: string,
  fallbackSettings: UserSettings
): Promise<{ subscriptions: Subscription[]; settings: UserSettings; syncNote: string }> {
  try {
    let activeSettings = fallbackSettings;

    const cloudSettings = await fetchUserSettings(userId);
    if (cloudSettings) {
      activeSettings = cloudSettings;
      saveLocalUserSettings(userId, cloudSettings);
    }

    const cloudSubs = await fetchCloudSubscriptions(userId);
    const localMap = new Map(getLocalSubscriptions(userId).map((row) => [row.id, row]));

    for (const item of cloudSubs) {
      const existing = localMap.get(item.id);
      upsertLocalSubscription({
        ...item,
        userId,
        notificationId: existing?.notificationId ?? null,
        calendarEventId: existing?.calendarEventId ?? null,
      });
    }

    const merged = getLocalSubscriptions(userId);
    const rescheduled = await rescheduleAllNotifications(merged, activeSettings);
    for (const [id, notifId] of rescheduled.entries()) {
      updateLocalNotificationId(id, notifId);
    }

    return {
      subscriptions: getLocalSubscriptions(userId),
      settings: activeSettings,
      syncNote: 'Synced (EU Cloud)',
    };
  } catch {
    return {
      subscriptions: getLocalSubscriptions(userId),
      settings: fallbackSettings,
      syncNote: 'Offline Mode (Cached)',
    };
  }
}

// Save locally first so offline edits still work, then sync alerts, calendar, and Firestore
export async function saveSubscriptionWithAlerts(
  userId: string,
  values: SubscriptionFormValues,
  existing: Subscription | null,
  settings: UserSettings
): Promise<{ subscriptions: Subscription[]; syncNote: string }> {
  const id = existing ? existing.id : Crypto.randomUUID();
  const canceled = existing ? existing.canceled : 0;

  if (existing?.notificationId) {
    await cancelScheduledNotification(existing.notificationId);
  }

  const draftSub: Subscription = {
    id,
    userId,
    name: values.name,
    price: values.price,
    cycle: values.cycle,
    nextBillingDate: values.nextBillingDate,
    renewalDate: values.renewalDate,
    minTermMonths: values.minTermMonths,
    noticeDays: values.noticeDays,
    trackCancellation: values.trackCancellation,
    isTrial: values.isTrial,
    trialEndDate: values.trialEndDate,
    notificationsEnabled: values.notificationsEnabled,
    customReminderDate: values.customReminderDate,
    reminderTime: values.reminderTime,
    calendarTime: values.calendarTime,
    calendarDuration: values.calendarDuration,
    canceled,
    notificationId: null,
    calendarEventId: existing?.calendarEventId ?? null,
  };

  const trackingDeadline = hasCancellationTracking(draftSub);
  const notificationId =
    canceled === 0 && trackingDeadline
      ? await scheduleSubscriptionReminder(draftSub, settings)
      : null;

  let calendarEventId: string | null = existing?.calendarEventId ?? null;
  if (canceled === 0 && trackingDeadline && values.syncCalendar) {
    calendarEventId = await upsertCalendarEvent(calendarEventId, {
      subName: draftSub.name,
      subPrice: draftSub.price,
      eventDateYMD: getEffectiveDeadlineYMD(draftSub),
      startTime: draftSub.calendarTime,
      durationMins: draftSub.calendarDuration,
      isTrial: draftSub.isTrial === 1,
      trialEndDate: draftSub.trialEndDate,
      renewalDate: draftSub.renewalDate,
    });
  } else if (calendarEventId) {
    await deleteCalendarEvent(calendarEventId);
    calendarEventId = null;
  }

  const finalSub: Subscription = { ...draftSub, notificationId, calendarEventId };
  upsertLocalSubscription(finalSub);

  let syncNote = 'Synced (EU Cloud)';
  try {
    await upsertCloudSubscription(finalSub);
  } catch {
    syncNote = 'Saved Locally (Offline)';
  }

  return { subscriptions: getLocalSubscriptions(userId), syncNote };
}

export async function toggleSubscriptionNotifications(
  userId: string,
  sub: Subscription,
  settings: UserSettings
): Promise<{ subscriptions: Subscription[]; syncNote: string }> {
  const nextEnabled = sub.notificationsEnabled === 1 ? 0 : 1;
  await cancelScheduledNotification(sub.notificationId);

  const updatedSub: Subscription = {
    ...sub,
    notificationsEnabled: nextEnabled,
    notificationId: null,
  };

  if (nextEnabled === 1 && updatedSub.canceled === 0) {
    updatedSub.notificationId = await scheduleSubscriptionReminder(updatedSub, settings);
  }

  upsertLocalSubscription(updatedSub);

  let syncNote = 'Synced (EU Cloud)';
  try {
    await upsertCloudSubscription(updatedSub);
  } catch {
    syncNote = 'Saved Locally (Offline)';
  }

  return { subscriptions: getLocalSubscriptions(userId), syncNote };
}

// Marking canceled removes device alerts and calendar events; reactivating recreates them
export async function toggleSubscriptionCanceledState(
  userId: string,
  sub: Subscription,
  settings: UserSettings
): Promise<{ subscriptions: Subscription[]; syncNote?: string }> {
  const nextCanceled = sub.canceled ? 0 : 1;
  let updatedSub: Subscription = { ...sub, canceled: nextCanceled };

  if (nextCanceled === 1) {
    await cancelScheduledNotification(sub.notificationId);
    await deleteCalendarEvent(sub.calendarEventId);
    updatedSub = { ...updatedSub, notificationId: null, calendarEventId: null };
  } else {
    const trackingDeadline = hasCancellationTracking(updatedSub);
    const notificationId = trackingDeadline
      ? await scheduleSubscriptionReminder(updatedSub, settings)
      : null;
    let calendarEventId: string | null = null;
    if (trackingDeadline && settings.defaultSyncCalendar) {
      calendarEventId = await upsertCalendarEvent(null, {
        subName: updatedSub.name,
        subPrice: updatedSub.price,
        eventDateYMD: getEffectiveDeadlineYMD(updatedSub),
        startTime: updatedSub.calendarTime,
        durationMins: updatedSub.calendarDuration,
        isTrial: updatedSub.isTrial === 1,
        trialEndDate: updatedSub.trialEndDate,
        renewalDate: updatedSub.renewalDate,
      });
    }
    updatedSub = { ...updatedSub, notificationId, calendarEventId };
  }

  upsertLocalSubscription(updatedSub);

  let syncNote: string | undefined;
  try {
    await upsertCloudSubscription(updatedSub);
  } catch {
    syncNote = 'Saved Locally (Offline)';
  }

  return { subscriptions: getLocalSubscriptions(userId), syncNote };
}

export async function deleteSubscriptionCompletely(
  userId: string,
  sub: Subscription
): Promise<{ subscriptions: Subscription[]; syncNote?: string }> {
  await cancelScheduledNotification(sub.notificationId);
  await deleteCalendarEvent(sub.calendarEventId);
  deleteLocalSubscription(sub.id);

  let syncNote: string | undefined;
  try {
    await deleteCloudSubscription(sub.id);
  } catch {
    syncNote = 'Deleted Locally (Offline)';
  }

  return { subscriptions: getLocalSubscriptions(userId), syncNote };
}

// Persist settings locally, reschedule every device alert, and push settings to Firestore
export async function updateUserSettingsAndReminders(
  userId: string,
  nextSettings: UserSettings
): Promise<{ subscriptions: Subscription[]; syncNote: string }> {
  saveLocalUserSettings(userId, nextSettings);

  const currentSubs = getLocalSubscriptions(userId);
  const rescheduled = await rescheduleAllNotifications(currentSubs, nextSettings);
  for (const [id, notifId] of rescheduled.entries()) {
    updateLocalNotificationId(id, notifId);
  }

  let syncNote = 'Synced (EU Cloud)';
  try {
    await saveUserSettings(userId, nextSettings);
  } catch {
    syncNote = 'Saved Locally (Offline)';
  }

  return { subscriptions: getLocalSubscriptions(userId), syncNote };
}

// Re-authenticate first so a wrong password never wipes device alerts, then erase cloud, local, and auth data
export async function eraseUserAccountAndLocalData(
  user: User,
  password: string,
  subs: Subscription[]
): Promise<void> {
  await reauthenticateUser(user, password);
  await deleteCloudUserData(user.uid);
  for (const item of subs) {
    await cancelScheduledNotification(item.notificationId);
    await deleteCalendarEvent(item.calendarEventId);
  }
  clearLocalSubscriptionsForUser(user.uid);
  await deleteAuthUser(user);
}
