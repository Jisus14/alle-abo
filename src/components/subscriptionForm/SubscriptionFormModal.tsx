// Create/edit subscription modal combining basics, dates, extras, alerts, and nested pickers.

import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { Subscription, UserSettings } from '../../types/subscription';
import {
  SubscriptionDateField,
  SubscriptionFormDraft,
  SubscriptionFormValues,
  applyPickedDateToDraft,
  applyTrackCancellationToggleToDraft,
  applyTrialToggleToDraft,
  buildInitialSubscriptionFormDraft,
  getDatePickerMetadata,
  validateSubscriptionFormDraft,
} from '../../utils/subscriptionFormHelpers';
import {
  computeChargeReminderDateTime,
  computeReminderDateTime,
  getDefaultReminderYMD,
  getEffectiveDeadlineYMD,
} from '../../utils/subscriptionMath';
import { SpringModal } from '../modals/SpringModal';
import { DatePickerModal } from '../pickers/DatePickerModal';
import { TimePickerModal } from '../pickers/TimePickerModal';
import { SubscriptionAlertsSection } from './SubscriptionAlertsSection';
import { SubscriptionBasicsSection } from './SubscriptionBasicsSection';
import { SubscriptionDatesSection } from './SubscriptionDatesSection';
import { SubscriptionDetailsExtrasSection } from './SubscriptionDetailsExtrasSection';

export type { SubscriptionFormValues };

interface Props {
  visible: boolean;
  initialSubscription: Subscription | null;
  settings: UserSettings;
  saving: boolean;
  onSave: (values: SubscriptionFormValues, existing: Subscription | null) => void;
  onClose: () => void;
}

type TimeFieldTarget = 'reminder' | 'calendar' | null;

export function SubscriptionFormModal({
  visible,
  initialSubscription,
  settings,
  saving,
  onSave,
  onClose,
}: Props) {
  const isEdit = !!initialSubscription;
  const [draft, setDraft] = useState<SubscriptionFormDraft>(() =>
    buildInitialSubscriptionFormDraft(initialSubscription, settings)
  );
  const [dateTarget, setDateTarget] = useState<SubscriptionDateField | null>(null);
  const [timeTarget, setTimeTarget] = useState<TimeFieldTarget>(null);

  useEffect(() => {
    if (visible) {
      setDraft(buildInitialSubscriptionFormDraft(initialSubscription, settings));
    }
  }, [visible, initialSubscription, settings]);

  function updateDraft<K extends keyof SubscriptionFormDraft>(
    key: K,
    value: SubscriptionFormDraft[K]
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  const showCancellationControls = draft.isTrial || draft.trackCancellation;
  const parsedNotice = Math.max(0, parseInt(draft.noticeDays, 10) || 0);
  const previewSub = {
    isTrial: draft.isTrial ? 1 : 0,
    trialEndDate: draft.isTrial ? draft.trialEndDate : null,
    renewalDate: draft.isTrial ? draft.trialEndDate : draft.renewalDate,
    noticeDays: parsedNotice,
    reminderLeadDays: draft.reminderLeadDays,
    customReminderDate: draft.useCustomReminderDate ? draft.customReminderDate : null,
    reminderTime: draft.reminderTime,
  };

  const effectiveDeadlineYMD = getEffectiveDeadlineYMD(previewSub);
  const defaultReminderYMD = getDefaultReminderYMD(previewSub);
  const computedReminder = computeReminderDateTime(previewSub, settings.defaultReminderTime);
  const computedChargeReminder = computeChargeReminderDateTime(
    { nextBillingDate: draft.nextBillingDate, reminderTime: draft.reminderTime },
    settings.defaultReminderTime
  );
  const reminderInPast =
    showCancellationControls &&
    draft.notificationsEnabled &&
    !isNaN(computedReminder.getTime()) &&
    computedReminder.getTime() <= Date.now();

  const datePickerMeta = getDatePickerMetadata(draft, dateTarget);

  function handleSubmit() {
    const result = validateSubscriptionFormDraft(draft);
    if (!result.ok) {
      Alert.alert(result.title, result.message);
      return;
    }
    onSave(result.values, initialSubscription);
  }

  return (
    <SpringModal
      visible={visible}
      onRequestClose={onClose}
      backdropStyle={styles.backdrop}
      cardStyle={styles.card}
      overlays={
        <>
          <DatePickerModal
            visible={dateTarget !== null}
            value={datePickerMeta.value}
            title={datePickerMeta.title}
            onSelect={(ymd) => setDraft((prev) => applyPickedDateToDraft(prev, dateTarget, ymd))}
            onClose={() => setDateTarget(null)}
          />

          <TimePickerModal
            visible={timeTarget !== null}
            value={timeTarget === 'calendar' ? draft.calendarTime : draft.reminderTime}
            title={timeTarget === 'calendar' ? 'Calendar Event Start Time' : 'Reminder Time'}
            onSelect={(timeStr) => {
              if (timeTarget === 'calendar') {
                updateDraft('calendarTime', timeStr);
              } else if (timeTarget === 'reminder') {
                updateDraft('reminderTime', timeStr);
              }
            }}
            onClose={() => setTimeTarget(null)}
          />
        </>
      }
    >
      <Text style={styles.title}>{isEdit ? 'Edit Subscription' : 'Add Subscription'}</Text>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <SubscriptionBasicsSection
          isEdit={isEdit}
          name={draft.name}
          price={draft.price}
          cycle={draft.cycle}
          category={draft.category}
          isTrial={draft.isTrial}
          onSelectProvider={(preset) =>
            setDraft((prev) => ({
              ...prev,
              name: preset.name,
              category: preset.category,
              cancelUrl: prev.cancelUrl.trim() ? prev.cancelUrl : preset.cancelUrl,
            }))
          }
          onChangeName={(val) => updateDraft('name', val)}
          onChangePrice={(val) => updateDraft('price', val)}
          onChangeCycle={(val) => updateDraft('cycle', val)}
          onChangeCategory={(val) => updateDraft('category', val)}
          onToggleTrial={(val) =>
            setDraft((prev) => applyTrialToggleToDraft(prev, val, isEdit))
          }
        />

        <SubscriptionDatesSection
          isTrial={draft.isTrial}
          trackCancellation={draft.trackCancellation}
          trialEndDate={draft.trialEndDate}
          nextBillingDate={draft.nextBillingDate}
          renewalDate={draft.renewalDate}
          noticeDays={draft.noticeDays}
          minTermMonths={draft.minTermMonths}
          effectiveDeadlineYMD={effectiveDeadlineYMD}
          onPressTrialEndDate={() => setDateTarget('trialEnd')}
          onPressNextBillingDate={() => setDateTarget('nextBilling')}
          onPressRenewalDate={() => setDateTarget('renewal')}
          onChangeNoticeDays={(val) => updateDraft('noticeDays', val)}
          onChangeMinTermMonths={(val) => updateDraft('minTermMonths', val)}
          onToggleTrackCancellation={(val) =>
            setDraft((prev) => applyTrackCancellationToggleToDraft(prev, val, isEdit))
          }
        />

        <SubscriptionDetailsExtrasSection
          cancelUrl={draft.cancelUrl}
          notes={draft.notes}
          isCanceled={initialSubscription?.canceled === 1}
          contractEndDate={draft.contractEndDate}
          onChangeCancelUrl={(val) => updateDraft('cancelUrl', val)}
          onChangeNotes={(val) => updateDraft('notes', val)}
          onPressContractEndDate={() => setDateTarget('contractEnd')}
          onClearContractEndDate={() => updateDraft('contractEndDate', '')}
        />

        <SubscriptionAlertsSection
          isTrial={draft.isTrial}
          showCancellationControls={showCancellationControls}
          globalNotificationsEnabled={settings.notificationsEnabled}
          notificationsEnabled={draft.notificationsEnabled}
          reminderLeadDays={draft.reminderLeadDays}
          useCustomReminderDate={draft.useCustomReminderDate}
          customReminderDate={draft.customReminderDate}
          reminderTime={draft.reminderTime}
          computedReminder={computedReminder}
          reminderInPast={reminderInPast}
          chargeReminderEnabled={draft.chargeReminderEnabled}
          computedChargeReminder={computedChargeReminder}
          syncCalendar={draft.syncCalendar}
          calendarTime={draft.calendarTime}
          calendarDuration={draft.calendarDuration}
          onToggleNotifications={(val) => updateDraft('notificationsEnabled', val)}
          onSelectLeadDays={(days) =>
            setDraft((prev) => ({
              ...prev,
              reminderLeadDays: days,
              useCustomReminderDate: false,
            }))
          }
          onSelectCustomReminder={() => {
            setDraft((prev) => ({
              ...prev,
              customReminderDate: prev.useCustomReminderDate
                ? prev.customReminderDate
                : defaultReminderYMD,
              useCustomReminderDate: true,
            }));
          }}
          onPressCustomReminderDate={() => setDateTarget('customReminder')}
          onPressReminderTime={() => setTimeTarget('reminder')}
          onToggleChargeReminder={(val) => updateDraft('chargeReminderEnabled', val)}
          onToggleSyncCalendar={(val) => updateDraft('syncCalendar', val)}
          onPressCalendarTime={() => setTimeTarget('calendar')}
          onSelectCalendarDuration={(val) => updateDraft('calendarDuration', val)}
        />
      </ScrollView>

      <View style={styles.footerRow}>
        <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={saving}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSubmit}
          disabled={saving}
        >
          <Text style={styles.saveBtnText}>
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : '+ Add Subscription'}
          </Text>
        </TouchableOpacity>
      </View>
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.75)', padding: 14 },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    gap: 12,
    maxHeight: '92%',
  },
  title: { color: '#f8fafc', fontSize: 20, fontWeight: '700' },
  scrollContent: { gap: 12, paddingBottom: 8 },
  footerRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#334155',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtnText: { color: '#f8fafc', fontWeight: '600' },
  saveBtn: {
    flex: 1.6,
    backgroundColor: '#22c55e',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtnText: { color: '#052e16', fontWeight: '700', fontSize: 15 },
});
