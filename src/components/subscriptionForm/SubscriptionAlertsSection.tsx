// Per-subscription notification schedule (FR-24 lead days, FR-25 charge alert) and calendar sync controls.

import React from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import {
  CalendarDuration,
  REMINDER_LEAD_DAYS_OPTIONS,
  ReminderLeadDays,
} from '../../types/subscription';
import { CALENDAR_DURATION_OPTIONS } from '../../utils/subscriptionFormHelpers';
import { formatLocalYMD } from '../../utils/subscriptionMath';

interface Props {
  isTrial: boolean;
  showCancellationControls: boolean;
  globalNotificationsEnabled: boolean;
  notificationsEnabled: boolean;
  reminderLeadDays: ReminderLeadDays;
  useCustomReminderDate: boolean;
  customReminderDate: string;
  reminderTime: string;
  computedReminder: Date;
  reminderInPast: boolean;
  chargeReminderEnabled: boolean;
  computedChargeReminder: Date;
  syncCalendar: boolean;
  calendarTime: string;
  calendarDuration: CalendarDuration;
  onToggleNotifications: (value: boolean) => void;
  onSelectLeadDays: (days: ReminderLeadDays) => void;
  onSelectCustomReminder: () => void;
  onPressCustomReminderDate: () => void;
  onPressReminderTime: () => void;
  onToggleChargeReminder: (value: boolean) => void;
  onToggleSyncCalendar: (value: boolean) => void;
  onPressCalendarTime: () => void;
  onSelectCalendarDuration: (duration: CalendarDuration) => void;
}

export function SubscriptionAlertsSection({
  isTrial,
  showCancellationControls,
  globalNotificationsEnabled,
  notificationsEnabled,
  reminderLeadDays,
  useCustomReminderDate,
  customReminderDate,
  reminderTime,
  computedReminder,
  reminderInPast,
  chargeReminderEnabled,
  computedChargeReminder,
  syncCalendar,
  calendarTime,
  calendarDuration,
  onToggleNotifications,
  onSelectLeadDays,
  onSelectCustomReminder,
  onPressCustomReminderDate,
  onPressReminderTime,
  onToggleChargeReminder,
  onToggleSyncCalendar,
  onPressCalendarTime,
  onSelectCalendarDuration,
}: Props) {
  const showTimePicker =
    (showCancellationControls && notificationsEnabled) || (!isTrial && chargeReminderEnabled);

  return (
    <>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Reminder Notifications</Text>

        {!globalNotificationsEnabled && (
          <Text style={styles.warnBanner}>
            Global reminders are turned OFF in Settings. Enable them there to receive alerts.
          </Text>
        )}

        {showCancellationControls && (
          <>
            <View style={styles.switchRow}>
              <Text style={styles.label}>Remind me to cancel</Text>
              <Switch value={notificationsEnabled} onValueChange={onToggleNotifications} />
            </View>

            {notificationsEnabled && (
              <>
                <Text style={styles.fieldLabel}>
                  {isTrial ? 'Days before trial ends (or Custom)' : 'Days before deadline (or Custom)'}
                </Text>
                <View style={styles.chipRow}>
                  {REMINDER_LEAD_DAYS_OPTIONS.map((days) => {
                    const active = !useCustomReminderDate && reminderLeadDays === days;
                    return (
                      <TouchableOpacity
                        key={days}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => onSelectLeadDays(days)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {days}d
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity
                    style={[styles.chip, useCustomReminderDate && styles.chipActive]}
                    onPress={onSelectCustomReminder}
                  >
                    <Text
                      style={[styles.chipText, useCustomReminderDate && styles.chipTextActive]}
                    >
                      Custom
                    </Text>
                  </TouchableOpacity>
                </View>

                {useCustomReminderDate && (
                  <TouchableOpacity style={styles.pickerRow} onPress={onPressCustomReminderDate}>
                    <Text style={styles.label}>Reminder date</Text>
                    <Text style={styles.valueBadge}>{customReminderDate}</Text>
                  </TouchableOpacity>
                )}

                <Text style={reminderInPast ? styles.warnBanner : styles.previewText}>
                  {reminderInPast
                    ? `Cancel alert (${formatLocalYMD(computedReminder)} at ${reminderTime}) is in the past — pick another lead time or custom date.`
                    : `Cancel alert: ${formatLocalYMD(computedReminder)} at ${reminderTime}`}
                </Text>
              </>
            )}
          </>
        )}

        {!isTrial && (
          <>
            {showCancellationControls && <View style={styles.divider} />}
            <View style={styles.switchRow}>
              <View style={styles.labelCol}>
                <Text style={styles.label}>2-day pre-charge reminder</Text>
                <Text style={styles.hint}>Get alerted 2 days before the next billing charge.</Text>
              </View>
              <Switch value={chargeReminderEnabled} onValueChange={onToggleChargeReminder} />
            </View>
            {chargeReminderEnabled && !isNaN(computedChargeReminder.getTime()) && (
              <Text style={styles.previewText}>
                Charge alert: {formatLocalYMD(computedChargeReminder)} at {reminderTime}
              </Text>
            )}
          </>
        )}

        {showTimePicker && (
          <TouchableOpacity style={styles.pickerRow} onPress={onPressReminderTime}>
            <Text style={styles.label}>Reminder time</Text>
            <Text style={styles.valueBadge}>{reminderTime}</Text>
          </TouchableOpacity>
        )}
      </View>

      {showCancellationControls && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Device Calendar</Text>

          <View style={styles.switchRow}>
            <Text style={styles.label}>Inject deadline into device calendar</Text>
            <Switch value={syncCalendar} onValueChange={onToggleSyncCalendar} />
          </View>

          {syncCalendar && (
            <>
              <TouchableOpacity
                style={[styles.pickerRow, calendarDuration === 0 && styles.dimmed]}
                disabled={calendarDuration === 0}
                onPress={onPressCalendarTime}
              >
                <Text style={styles.label}>Calendar event time</Text>
                <Text style={styles.valueBadge}>
                  {calendarDuration === 0 ? 'All-day' : calendarTime}
                </Text>
              </TouchableOpacity>

              <View style={styles.chipRow}>
                {CALENDAR_DURATION_OPTIONS.map((option) => {
                  const active = calendarDuration === option.value;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => onSelectCalendarDuration(option.value)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  sectionTitle: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  divider: { height: 1, backgroundColor: '#1e293b', marginVertical: 2 },
  fieldLabel: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  labelCol: { flex: 1, gap: 2 },
  label: { color: '#f8fafc', fontSize: 14, fontWeight: '600' },
  hint: { color: '#94a3b8', fontSize: 12, lineHeight: 16 },
  chipRow: { flexDirection: 'row', gap: 5 },
  chip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#334155',
    alignItems: 'center',
  },
  chipActive: { backgroundColor: '#38bdf8' },
  chipText: { color: '#cbd5e1', fontSize: 11, fontWeight: '700' },
  chipTextActive: { color: '#0f172a' },
  pickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  dimmed: { opacity: 0.45 },
  valueBadge: { color: '#38bdf8', fontSize: 14, fontWeight: '700' },
  previewText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  warnBanner: {
    color: '#fbbf24',
    fontSize: 12,
    fontWeight: '600',
    backgroundColor: '#451a03',
    padding: 8,
    borderRadius: 6,
  },
});
