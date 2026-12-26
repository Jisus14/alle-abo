// Orchestrates subscription actions across SQLite, Firestore, notifications, and device calendar.

import * as Crypto from 'expo-crypto';
import type { User } from 'firebase/auth';
import type { Subscription, UserSettings } from '../types/subscription';
import type { SubscriptionFormValues } from '../utils/subscriptionFormHelpers';
import {
  getEffectiveDeadlineYMD,
  hasCancellationTracking,
  rollSubscriptionForward,
  shouldAutoArchive,
} from '../utils/subscriptionMath';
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
  addPendingDelete,
  clearLocalSubscriptionsForUser,
  deleteLocalSubscription,
  getLocalSubscriptions,
  getPendingDeleteIds,
  removePendingDelete,
  saveLocalUserSettings,
  updateLocalNotificationIds,
  upsertLocalSubscription,
} from './localDb';
import {
  cancelAllAlertsForSubscription,
  cancelScheduledNotification,
  rescheduleAllNotifications,
  scheduleChargeReminder,
  scheduleSubscriptionReminder,
} from './notifications';

// FR-21b: Move any canceled subscriptions whose contract end date has passed into Archive
export async function runAutoArchiveSweep(userId: string): Promise<Subscription[]> {
  const currentSubs = getLocalSubscriptions(userId);
  for (const item of currentSubs) {
    if (shouldAutoArchive(item)) {
      await cancelAllAlertsForSubscription(item);
      await deleteCalendarEvent(item.calendarEventId);
      const archivedSub: Subscription = {
        ...item,
        archived: 1,
        notificationId: null,
        chargeNotificationId: null,
        calendarEventId: null,
      };
      upsertLocalSubscription(archivedSub);
      try {
        await upsertCloudSubscription(archivedSub);
      } catch {}
    }
  }
  return getLocalSubscriptions(userId);
}

// Advance past recurring billing/deadline dates using each sub's saved anchor day
export async function runCycleRolloverSweep(
  userId: string,
  settings: UserSettings
): Promise<Subscription[]> {
  const currentSubs = getLocalSubscriptions(userId);
  for (const item of currentSubs) {
    const { subscription: rolled, changed } = rollSubscriptionForward(item);
    if (!changed) continue;

    await cancelAllAlertsForSubscription(item);
    const trackingDeadline = hasCancellationTracking(rolled);
    const notificationId = trackingDeadline
      ? await scheduleSubscriptionReminder(rolled, settings)
      : null;
    const chargeNotificationId = await scheduleChargeReminder(rolled, settings);

    let calendarEventId: string | null = item.calendarEventId;
    if (calendarEventId && trackingDeadline) {
      calendarEventId = await upsertCalendarEvent(calendarEventId, {
        subName: rolled.name,
        subPrice: rolled.price,
        eventDateYMD: getEffectiveDeadlineYMD(rolled),
        startTime: rolled.calendarTime,
        durationMins: rolled.calendarDuration,
        isTrial: false,
        trialEndDate: null,
        renewalDate: rolled.renewalDate,
      });
    }

    const updated: Subscription = {
      ...rolled,
      notificationId,
      chargeNotificationId,
      calendarEventId,
    };
    upsertLocalSubscription(updated);
    try {
      await upsertCloudSubscription(updated);
    } catch {}
  }
  return getLocalSubscriptions(userId);
}

// Replay offline-delete tombstones, pull cloud data without resurrecting deletes, and reschedule alerts
export async function syncUserDataFromCloud(
  userId: string,
  fallbackSettings: UserSettings
): Promise<{ subscriptions: Subscription[]; settings: UserSettings; syncNote: string }> {
  try {
    let activeSettings = fallbackSettings;

    // Retry any queued offline deletes before pulling from Firestore (HLD §2.3)
    const pendingDeletes = getPendingDeleteIds(userId);
    const stillPending = new Set<string>();
    for (const deletedId of pendingDeletes) {
      try {
        await deleteCloudSubscription(deletedId);
        removePendingDelete(deletedId);
      } catch {
        stillPending.add(deletedId);
      }
    }

    const cloudSettings = await fetchUserSettings(userId);
    if (cloudSettings) {
      activeSettings = cloudSettings;
      saveLocalUserSettings(userId, cloudSettings);
    }

    const cloudSubs = await fetchCloudSubscriptions(userId);
    const localMap = new Map(getLocalSubscriptions(userId).map((row) => [row.id, row]));

    for (const item of cloudSubs) {
      if (stillPending.has(item.id)) continue;
      const existing = localMap.get(item.id);
      upsertLocalSubscription({
        ...item,
        userId,
        notificationId: existing?.notificationId ?? null,
        chargeNotificationId: existing?.chargeNotificationId ?? null,
        calendarEventId: existing?.calendarEventId ?? null,
      });
    }

    await runAutoArchiveSweep(userId);
    const afterRollover = await runCycleRolloverSweep(userId, activeSettings);
    const rescheduled = await rescheduleAllNotifications(afterRollover, activeSettings);
    for (const [id, ids] of rescheduled.entries()) {
      updateLocalNotificationIds(id, ids.notificationId, ids.chargeNotificationId);
    }

    return {
      subscriptions: getLocalSubscriptions(userId),
      settings: activeSettings,
      syncNote: 'Synced (EU Cloud)',
    };
  } catch {
    await runAutoArchiveSweep(userId);
    return {
      subscriptions: await runCycleRolloverSweep(userId, fallbackSettings),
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

  if (existing) {
    await cancelAllAlertsForSubscription(existing);
  }

  const baseArchived = existing ? existing.archived : 0;
  const shouldArchiveNow = shouldAutoArchive({
    canceled,
    archived: baseArchived,
    contractEndDate: values.contractEndDate,
  });
  const archived = canceled === 1 && (baseArchived === 1 || shouldArchiveNow) ? 1 : 0;

  const draftSub: Subscription = {
    id,
    userId,
    name: values.name,
    price: values.price,
    cycle: values.cycle,
    category: values.category,
    nextBillingDate: values.nextBillingDate,
    renewalDate: values.renewalDate,
    billingAnchorDay: values.billingAnchorDay,
    renewalAnchorDay: values.renewalAnchorDay,
    minTermMonths: values.minTermMonths,
    noticeDays: values.noticeDays,
    trackCancellation: values.trackCancellation,
    isTrial: values.isTrial,
    trialEndDate: values.trialEndDate,
    cancelUrl: values.cancelUrl,
    notes: values.notes,
    contractEndDate: values.contractEndDate,
    archived,
    notificationsEnabled: values.notificationsEnabled,
    reminderLeadDays: values.reminderLeadDays,
    customReminderDate: values.customReminderDate,
    reminderTime: values.reminderTime,
    chargeReminderEnabled: values.chargeReminderEnabled,
    calendarTime: values.calendarTime,
    calendarDuration: values.calendarDuration,
    canceled,
    notificationId: null,
    chargeNotificationId: null,
    calendarEventId: existing?.calendarEventId ?? null,
  };

  const isActive = canceled === 0 && archived === 0;
  const trackingDeadline = hasCancellationTracking(draftSub);
  const notificationId =
    isActive && trackingDeadline ? await scheduleSubscriptionReminder(draftSub, settings) : null;
  const chargeNotificationId = isActive ? await scheduleChargeReminder(draftSub, settings) : null;

  let calendarEventId: string | null = existing?.calendarEventId ?? null;
  if (isActive && trackingDeadline && values.syncCalendar) {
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

  const finalSub: Subscription = {
    ...draftSub,
    notificationId,
    chargeNotificationId,
    calendarEventId,
  };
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

  if (nextEnabled === 1 && updatedSub.canceled === 0 && updatedSub.archived === 0) {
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

// Marking canceled removes alerts/calendar and optionally records contract end date (FR-21a/b)
export async function toggleSubscriptionCanceledState(
  userId: string,
  sub: Subscription,
  settings: UserSettings,
  contractEndDate?: string | null
): Promise<{ subscriptions: Subscription[]; syncNote?: string }> {
  const nextCanceled = sub.canceled ? 0 : 1;
  let updatedSub: Subscription;

  if (nextCanceled === 1) {
    await cancelAllAlertsForSubscription(sub);
    await deleteCalendarEvent(sub.calendarEventId);
    const nextEndDate = contractEndDate !== undefined ? contractEndDate : sub.contractEndDate;
    const autoArchived = shouldAutoArchive({
      canceled: 1,
      archived: 0,
      contractEndDate: nextEndDate,
    })
      ? 1
      : 0;
    updatedSub = {
      ...sub,
      canceled: 1,
      archived: autoArchived,
      contractEndDate: nextEndDate,
      notificationId: null,
      chargeNotificationId: null,
      calendarEventId: null,
    };
  } else {
    const reactivatedBase: Subscription = {
      ...sub,
      canceled: 0,
      archived: 0,
      contractEndDate: null,
    };
    const trackingDeadline = hasCancellationTracking(reactivatedBase);
    const notificationId = trackingDeadline
      ? await scheduleSubscriptionReminder(reactivatedBase, settings)
      : null;
    const chargeNotificationId = await scheduleChargeReminder(reactivatedBase, settings);
    let calendarEventId: string | null = null;
    if (trackingDeadline && settings.defaultSyncCalendar) {
      calendarEventId = await upsertCalendarEvent(null, {
        subName: reactivatedBase.name,
        subPrice: reactivatedBase.price,
        eventDateYMD: getEffectiveDeadlineYMD(reactivatedBase),
        startTime: reactivatedBase.calendarTime,
        durationMins: reactivatedBase.calendarDuration,
        isTrial: reactivatedBase.isTrial === 1,
        trialEndDate: reactivatedBase.trialEndDate,
        renewalDate: reactivatedBase.renewalDate,
      });
    }
    updatedSub = {
      ...reactivatedBase,
      notificationId,
      chargeNotificationId,
      calendarEventId,
    };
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

// Delete locally and queue a tombstone if offline so pull-sync never resurrects the deleted sub (HLD §2.3)
export async function deleteSubscriptionCompletely(
  userId: string,
  sub: Subscription
): Promise<{ subscriptions: Subscription[]; syncNote?: string }> {
  await cancelAllAlertsForSubscription(sub);
  await deleteCalendarEvent(sub.calendarEventId);
  deleteLocalSubscription(sub.id);

  let syncNote: string | undefined;
  try {
    await deleteCloudSubscription(sub.id);
    removePendingDelete(sub.id);
  } catch {
    addPendingDelete(userId, sub.id);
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
  for (const [id, ids] of rescheduled.entries()) {
    updateLocalNotificationIds(id, ids.notificationId, ids.chargeNotificationId);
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
    await cancelAllAlertsForSubscription(item);
    await deleteCalendarEvent(item.calendarEventId);
  }
  clearLocalSubscriptionsForUser(user.uid);
  await deleteAuthUser(user);
}
