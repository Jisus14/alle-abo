// Individual subscription row card with urgency highlight, deadline meta, and quick actions.

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { Subscription, UserSettings } from '../../types/subscription';
import {
  computeReminderDateTime,
  daysUntil,
  formatLocalYMD,
  getEffectiveDeadlineYMD,
  hasCancellationTracking,
} from '../../utils/subscriptionMath';

interface Props {
  subscription: Subscription;
  settings: UserSettings;
  onPressCard: (subscription: Subscription) => void;
  onToggleNotifications: (subscription: Subscription) => void;
  onToggleCanceled: (subscription: Subscription) => void;
  onDelete: (subscription: Subscription) => void;
}

export function SubscriptionCard({
  subscription,
  settings,
  onPressCard,
  onToggleNotifications,
  onToggleCanceled,
  onDelete,
}: Props) {
  const isTrial = subscription.isTrial === 1;
  const trackingDeadline = hasCancellationTracking(subscription);
  const deadlineYMD = getEffectiveDeadlineYMD(subscription);
  const remaining = daysUntil(deadlineYMD);
  // Highlight tracked active subs in red once fewer than 14 days remain before the cancel deadline
  const isUrgent = subscription.canceled === 0 && trackingDeadline && remaining < 14;
  const reminderDt = computeReminderDateTime(subscription, settings.defaultReminderTime);
  const reminderActive =
    subscription.canceled === 0 &&
    trackingDeadline &&
    settings.notificationsEnabled &&
    subscription.notificationsEnabled === 1;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={() => onPressCard(subscription)}
      style={[
        styles.card,
        isTrial && subscription.canceled === 0 && styles.cardTrial,
        isUrgent && styles.cardUrgent,
        subscription.canceled === 1 && styles.cardCanceled,
      ]}
    >
      <View style={styles.cardTop}>
        <View style={styles.nameRow}>
          <Text style={styles.cardName}>{subscription.name}</Text>
          {isTrial && subscription.canceled === 0 && (
            <View style={styles.trialPill}>
              <Text style={styles.trialPillText}>FREE TRIAL</Text>
            </View>
          )}
          {subscription.canceled === 1 && <Text style={styles.canceledTag}>(Canceled)</Text>}
        </View>
        <Text style={styles.cardPrice}>
          €{subscription.price.toFixed(2)} / {subscription.cycle}
        </Text>
      </View>

      {isTrial && subscription.trialEndDate ? (
        <Text style={styles.cardMeta}>
          Charged on: {subscription.trialEndDate} ({daysUntil(subscription.trialEndDate)}d)
          {subscription.noticeDays > 0 ? ` • Cancel by: ${deadlineYMD}` : ''}
        </Text>
      ) : trackingDeadline ? (
        <Text style={styles.cardMeta}>
          Next billing: {subscription.nextBillingDate} • Cancel by: {deadlineYMD} ({remaining}d)
        </Text>
      ) : (
        <Text style={styles.cardMeta}>
          Next billing: {subscription.nextBillingDate} ({daysUntil(subscription.nextBillingDate)}d)
        </Text>
      )}

      <Text style={styles.cardSubMeta}>
        {subscription.minTermMonths !== null ? `Min term: ${subscription.minTermMonths}m • ` : ''}
        {!trackingDeadline
          ? 'Tracker only • Tap to edit'
          : reminderActive
            ? `Alert: ${formatLocalYMD(reminderDt)} ${subscription.reminderTime}`
            : subscription.canceled === 0
              ? 'Alert: Muted'
              : 'No active alert'}
        {trackingDeadline && subscription.calendarEventId
          ? ` • Cal: ${subscription.calendarDuration === 0 ? 'All-day' : subscription.calendarTime}`
          : ''}
      </Text>

      <View style={styles.cardActions}>
        {subscription.canceled === 0 && trackingDeadline && (
          <TouchableOpacity onPress={() => onToggleNotifications(subscription)}>
            <Text style={styles.actionLink}>
              {subscription.notificationsEnabled === 1 ? 'Mute Alert' : 'Enable Alert'}
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={() => onToggleCanceled(subscription)}>
          <Text style={styles.actionLink}>
            {subscription.canceled === 1 ? 'Reactivate' : 'Mark Canceled'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => onDelete(subscription)}>
          <Text style={[styles.actionLink, styles.deleteAction]}>Delete</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1e293b',
    padding: 12,
    borderRadius: 10,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#38bdf8',
    gap: 4,
  },
  cardTrial: { borderLeftColor: '#f59e0b' },
  cardUrgent: { borderLeftColor: '#ef4444' },
  cardCanceled: { opacity: 0.6, borderLeftColor: '#64748b' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' },
  cardName: { color: '#f8fafc', fontSize: 16, fontWeight: '700' },
  trialPill: {
    backgroundColor: '#78350f',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  trialPillText: { color: '#fde68a', fontSize: 10, fontWeight: '800' },
  canceledTag: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  cardPrice: { color: '#38bdf8', fontSize: 15, fontWeight: '600' },
  cardMeta: { color: '#cbd5e1', fontSize: 12 },
  cardSubMeta: { color: '#94a3b8', fontSize: 11, marginBottom: 4 },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 2 },
  actionLink: { color: '#60a5fa', fontSize: 13, fontWeight: '600' },
  deleteAction: { color: '#f87171' },
});
