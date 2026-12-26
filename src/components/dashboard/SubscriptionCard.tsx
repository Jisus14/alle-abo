// Individual subscription row card with category pill, urgency highlight, cancel link, and quick actions.

import React from 'react';
import { Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getCategoryMeta } from '../../constants/categories';
import type { Subscription, UserSettings } from '../../types/subscription';
import {
  computeReminderDateTime,
  daysUntil,
  formatLocalYMD,
  getEffectiveDeadlineYMD,
  hasCancellationTracking,
  sanitizeExternalUrl,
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
  const isArchived = subscription.archived === 1;
  const isCanceled = subscription.canceled === 1;
  const trackingDeadline = hasCancellationTracking(subscription);
  const deadlineYMD = getEffectiveDeadlineYMD(subscription);
  const remaining = daysUntil(deadlineYMD);
  const isUrgent = !isCanceled && !isArchived && trackingDeadline && remaining < 14;
  const reminderDt = computeReminderDateTime(subscription, settings.defaultReminderTime);
  const reminderActive =
    !isCanceled &&
    !isArchived &&
    trackingDeadline &&
    settings.notificationsEnabled &&
    subscription.notificationsEnabled === 1;
  const categoryMeta = getCategoryMeta(subscription.category);
  const safeCancelUrl = sanitizeExternalUrl(subscription.cancelUrl);

  async function handleOpenCancelUrl() {
    if (!safeCancelUrl) return;
    try {
      await Linking.openURL(safeCancelUrl);
    } catch {
      Alert.alert('Could Not Open Link', 'Unable to open this URL on your device.');
    }
  }

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={() => onPressCard(subscription)}
      style={[
        styles.card,
        { borderLeftColor: categoryMeta.accentColor },
        isTrial && !isCanceled && styles.cardTrial,
        isUrgent && styles.cardUrgent,
        (isCanceled || isArchived) && styles.cardCanceled,
      ]}
    >
      <View style={styles.cardTop}>
        <View style={styles.nameRow}>
          <Text style={styles.cardName}>{subscription.name}</Text>
          <View style={[styles.categoryPill, { backgroundColor: categoryMeta.badgeBg }]}>
            <Text style={[styles.categoryPillText, { color: categoryMeta.badgeText }]}>
              {categoryMeta.label}
            </Text>
          </View>
          {isTrial && !isCanceled && (
            <View style={styles.trialPill}>
              <Text style={styles.trialPillText}>FREE TRIAL</Text>
            </View>
          )}
          {isArchived ? (
            <Text style={styles.canceledTag}>(Archived)</Text>
          ) : (
            isCanceled && <Text style={styles.canceledTag}>(Canceled)</Text>
          )}
        </View>
        <Text style={styles.cardPrice}>
          €{subscription.price.toFixed(2)} / {subscription.cycle}
        </Text>
      </View>

      {isArchived || isCanceled ? (
        <Text style={styles.cardMeta}>
          {subscription.contractEndDate
            ? `Contract ends: ${subscription.contractEndDate}`
            : `Next billing was: ${subscription.nextBillingDate}`}
        </Text>
      ) : isTrial && subscription.trialEndDate ? (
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
        {isArchived
          ? 'Archived contract'
          : !trackingDeadline
            ? 'Tracker only'
            : reminderActive
              ? `Alert (${subscription.reminderLeadDays}d): ${formatLocalYMD(reminderDt)} ${subscription.reminderTime}`
              : !isCanceled
                ? 'Alert: Muted'
                : 'No active alert'}
        {!isCanceled && !isArchived && !isTrial && subscription.chargeReminderEnabled === 1
          ? ' • 2d charge alert'
          : ''}
        {!isCanceled && !isArchived && trackingDeadline && subscription.calendarEventId
          ? ` • Cal: ${subscription.calendarDuration === 0 ? 'All-day' : subscription.calendarTime}`
          : ''}
      </Text>

      {subscription.notes ? (
        <Text style={styles.noteText} numberOfLines={1}>
          Note: {subscription.notes}
        </Text>
      ) : null}

      <View style={styles.cardActions}>
        {safeCancelUrl && !isArchived && (
          <TouchableOpacity onPress={handleOpenCancelUrl}>
            <Text style={[styles.actionLink, styles.cancelPageLink]}>Cancel Page ↗</Text>
          </TouchableOpacity>
        )}
        {!isCanceled && !isArchived && trackingDeadline && (
          <TouchableOpacity onPress={() => onToggleNotifications(subscription)}>
            <Text style={styles.actionLink}>
              {subscription.notificationsEnabled === 1 ? 'Mute Alert' : 'Enable Alert'}
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={() => onToggleCanceled(subscription)}>
          <Text style={styles.actionLink}>
            {isArchived ? 'Restore' : isCanceled ? 'Reactivate' : 'Mark Canceled'}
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
  cardCanceled: { opacity: 0.65, borderLeftColor: '#64748b' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' },
  cardName: { color: '#f8fafc', fontSize: 16, fontWeight: '700' },
  categoryPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 },
  categoryPillText: { fontSize: 10, fontWeight: '700' },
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
  cardSubMeta: { color: '#94a3b8', fontSize: 11 },
  noteText: { color: '#cbd5e1', fontSize: 11, fontStyle: 'italic' },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4 },
  actionLink: { color: '#60a5fa', fontSize: 13, fontWeight: '600' },
  cancelPageLink: { color: '#38bdf8' },
  deleteAction: { color: '#f87171' },
});
