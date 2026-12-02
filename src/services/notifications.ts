// Local notification scheduling and Android channel setup.

import { Alert, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Subscription, UserSettings } from '../types/subscription';
import {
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

// Skip scheduling if muted, canceled, tracker-only, or the reminder time has already passed
export async function scheduleSubscriptionReminder(
  sub: Subscription,
  settings: UserSettings
): Promise<string | null> {
  if (
    !settings.notificationsEnabled ||
    !hasCancellationTracking(sub) ||
    sub.notificationsEnabled === 0 ||
    sub.canceled === 1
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

export async function cancelScheduledNotification(notificationId: string | null): Promise<void> {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch {}
}

// Cancel all existing alerts and reschedule active ones after cloud sync or settings changes
export async function rescheduleAllNotifications(
  subs: Subscription[],
  settings: UserSettings
): Promise<Map<string, string | null>> {
  const result = new Map<string, string | null>();

  for (const sub of subs) {
    await cancelScheduledNotification(sub.notificationId);
    if (
      settings.notificationsEnabled &&
      hasCancellationTracking(sub) &&
      sub.notificationsEnabled === 1 &&
      sub.canceled === 0
    ) {
      const nextId = await scheduleSubscriptionReminder(sub, settings);
      result.set(sub.id, nextId);
    } else {
      result.set(sub.id, null);
    }
  }

  return result;
}
