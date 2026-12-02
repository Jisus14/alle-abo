// Per-subscription notification schedule and device calendar sync controls.

import React from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import type { CalendarDuration } from '../../types/subscription';
import { CALENDAR_DURATION_OPTIONS } from '../../utils/subscriptionFormHelpers';
import { formatLocalYMD } from '../../utils/subscriptionMath';

interface Props {
  isTrial: boolean;
  globalNotificationsEnabled: boolean;
  notificationsEnabled: boolean;
  useCustomReminderDate: boolean;
  customReminderDate: string;
  reminderTime: string;
  computedReminder: Date;
  reminderInPast: boolean;
  syncCalendar: boolean;
  calendarTime: string;
  calendarDuration: CalendarDuration;
  onToggleNotifications: (value: boolean) => void;
  onSelectAutoReminder: () => void;
  onSelectCustomReminder: () => void;
  onPressCustomReminderDate: () => void;
  onPressReminderTime: () => void;
  onToggleSyncCalendar: (value: boolean) => void;
  onPressCalendarTime: () => void;
  onSelectCalendarDuration: (duration: CalendarDuration) => void;
}

export function SubscriptionAlertsSection({
  isTrial,
  globalNotificationsEnabled,
  notificationsEnabled,
  useCustomReminderDate,
  customReminderDate,
  reminderTime,
  computedReminder,
  reminderInPast,
  syncCalendar,
  calendarTime,
  calendarDuration,
  onToggleNotifications,
  onSelectAutoReminder,
  onSelectCustomReminder,
  onPressCustomReminderDate,
  onPressReminderTime,
  onToggleSyncCalendar,
  onPressCalendarTime,
  onSelectCalendarDuration,
}: Props) {
  return (
    <>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Reminder Notification</Text>

        {!globalNotificationsEnabled && (
          <Text style={styles.warnBanner}>
            Global reminders are turned OFF in Settings. Enable them there to receive alerts.
          </Text>
        )}

        <View style={styles.switchRow}>
          <Text style={styles.label}>Remind me to cancel</Text>
          <Switch value={notificationsEnabled} onValueChange={onToggleNotifications} />
        </View>

        {notificationsEnabled && (
          <>
            <View style={styles.chipRow}>
              <TouchableOpacity
                style={[styles.chip, !useCustomReminderDate && styles.chipActive]}
                onPress={onSelectAutoReminder}
              >
                <Text style={[styles.chipText, !useCustomReminderDate && styles.chipTextActive]}>
                  {isTrial ? 'Auto (3d before)' : 'Auto (7d before)'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.chip, useCustomReminderDate && styles.chipActive]}
                onPress={onSelectCustomReminder}
              >
                <Text style={[styles.chipText, useCustomReminderDate && styles.chipTextActive]}>
                  Custom Date
                </Text>
              </TouchableOpacity>
            </View>

            {useCustomReminderDate && (
              <TouchableOpacity style={styles.pickerRow} onPress={onPressCustomReminderDate}>
                <Text style={styles.label}>Reminder date</Text>
                <Text style={styles.valueBadge}>{customReminderDate}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.pickerRow} onPress={onPressReminderTime}>
              <Text style={styles.label}>Reminder time</Text>
              <Text style={styles.valueBadge}>{reminderTime}</Text>
            </TouchableOpacity>

            <Text style={reminderInPast ? styles.warnBanner : styles.previewText}>
              {reminderInPast
                ? `Scheduled time (${formatLocalYMD(computedReminder)} at ${reminderTime}) is in the past — pick a custom date/time to get alerted.`
                : `Alert scheduled for ${formatLocalYMD(computedReminder)} at ${reminderTime}`}
            </Text>
          </>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Device Calendar</Text>

        <View style={styles.switchRow}>
          <Text style={styles.label}>Inject deadline into device calendar</Text>
          <Switch value={syncCalendar} onValueChange={onToggleSyncCalendar} />
        </View>

        {syncCalendar && (
          <>
            {/* Disable start time picker when duration is set to All-day */}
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
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  label: { color: '#f8fafc', fontSize: 14, fontWeight: '600' },
  chipRow: { flexDirection: 'row', gap: 6 },
  chip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#334155',
    alignItems: 'center',
  },
  chipActive: { backgroundColor: '#38bdf8' },
  chipText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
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
