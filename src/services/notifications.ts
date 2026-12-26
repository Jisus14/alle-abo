// Local notification scheduling for cancellation deadlines, trial ends, and 2-day charge reminders.

import { Alert, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Subscription, UserSettings } from '../types/subscription';
import {
  computeChargeReminderDateTime,
  computeReminderDateTime,
  getEffectiveDeadlineYMD,
  hasCancellationTracking,
} from '../utils/subscriptionMath';

export const CHANNEL_ID = 'alle-abo-default';
export const VIBRATION_PATTERN = [0, 350, 200, 350];

// Old channel IDs from earlier test builds; removed on startup so Android settings stay clean
const LEGACY_CHANNEL_IDS = [
  'alle-abo-reminders',
  'alle-abo-reminders-v2',
  'alle-abo-reminders-v3',
  'alle-abo-reminders-v4',
  'alle-abo-reminders-v5',
];

export interface ScheduledSubscriptionNotificationIds {
  notificationId: string | null;
  chargeNotificationId: string | null;
}

// Show banners and play sound even when a reminder arrives while the app is open
export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function setupNotifications(): Promise<boolean> {
  if (Platform.OS === 'android') {
    for (const oldId of LEGACY_CHANNEL_IDS) {
      try {
        await Notifications.deleteNotificationChannelAsync(oldId);
      } catch {}
    }

    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.HIGH,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
      vibrationPattern: VIBRATION_PATTERN,
      showBadge: true,
    });
  }
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export async function scheduleTestNotification(): Promise<void> {
  const granted = await setupNotifications();
  if (!granted) {
    Alert.alert('Permission needed', 'Enable notification permissions in phone settings.');
    return;
  }
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'This is a test notification',
      body: 'This is a test notification to verify that notifications are working correctly.',
      sound: true,
      vibrate: VIBRATION_PATTERN,
      priority: Notifications.AndroidNotificationPriority.HIGH,
      sticky: true,
      autoDismiss: false,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId: CHANNEL_ID,
    },
  });
  Alert.alert('Scheduled', 'Alert will fire in 5 seconds.');
}

// Schedule cancellation deadline (FR-13/FR-24) or free-trial end (FR-14) local notification
export async function scheduleSubscriptionReminder(
  sub: Subscription,
  settings: UserSettings
): Promise<string | null> {
  if (
    !settings.notificationsEnabled ||
    !hasCancellationTracking(sub) ||
    sub.notificationsEnabled === 0 ||
    sub.canceled === 1 ||
    sub.archived === 1
  ) {
    return null;
  }

  const triggerDate = computeReminderDateTime(sub, settings.defaultReminderTime);
  if (isNaN(triggerDate.getTime()) || triggerDate.getTime() <= Date.now()) {
    return null;
  }

  if (!(await setupNotifications())) {
    return null;
  }

  const isTrial = sub.isTrial === 1 && !!sub.trialEndDate;
  const deadlineYMD = getEffectiveDeadlineYMD(sub);

  const title = isTrial ? `Free trial ending: ${sub.name}` : `Cancel ${sub.name} soon`;
  const body = isTrial
    ? `You will be charged €${sub.price.toFixed(2)} on ${sub.trialEndDate}. Cancel before then to avoid charges.`
    : `Cancellation deadline is ${deadlineYMD} (renews ${sub.renewalDate}).`;

  return Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      vibrate: VIBRATION_PATTERN,
      priority: Notifications.AndroidNotificationPriority.HIGH,
      sticky: true,
      autoDismiss: false,
      data: { subscriptionId: sub.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      channelId: CHANNEL_ID,
    },
  });
}

// FR-25: Schedule optional local alert 2 days before a regular billing charge
export async function scheduleChargeReminder(
  sub: Subscription,
  settings: UserSettings
): Promise<string | null> {
  if (
    !settings.notificationsEnabled ||
    sub.chargeReminderEnabled === 0 ||
    sub.isTrial === 1 ||
    sub.canceled === 1 ||
    sub.archived === 1
  ) {
    return null;
  }

  const triggerDate = computeChargeReminderDateTime(sub, settings.defaultReminderTime);
  if (isNaN(triggerDate.getTime()) || triggerDate.getTime() <= Date.now()) {
    return null;
  }

  if (!(await setupNotifications())) {
    return null;
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: `Upcoming charge: ${sub.name}`,
      body: `€${sub.price.toFixed(2)} will be billed on ${sub.nextBillingDate}.`,
      sound: true,
      vibrate: VIBRATION_PATTERN,
      priority: Notifications.AndroidNotificationPriority.HIGH,
      sticky: true,
      autoDismiss: false,
      data: { subscriptionId: sub.id },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
      channelId: CHANNEL_ID,
    },
  });
}

export async function cancelScheduledNotification(notificationId: string | null): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {}
}

export async function cancelAllAlertsForSubscription(
  sub: Pick<Subscription, 'notificationId' | 'chargeNotificationId'>
): Promise<void> {
  await cancelScheduledNotification(sub.notificationId);
  await cancelScheduledNotification(sub.chargeNotificationId);
}

// Cancel all existing alerts and reschedule active deadline + charge reminders
export async function rescheduleAllNotifications(
  subs: Subscription[],
  settings: UserSettings
): Promise<Map<string, ScheduledSubscriptionNotificationIds>> {
  const result = new Map<string, ScheduledSubscriptionNotificationIds>();

  for (const sub of subs) {
    await cancelAllAlertsForSubscription(sub);
    if (settings.notificationsEnabled && sub.canceled === 0 && sub.archived === 0) {
      const notificationId = await scheduleSubscriptionReminder(sub, settings);
      const chargeNotificationId = await scheduleChargeReminder(sub, settings);
      result.set(sub.id, { notificationId, chargeNotificationId });
    } else {
      result.set(sub.id, { notificationId: null, chargeNotificationId: null });
    }
  }

  return result;
}
