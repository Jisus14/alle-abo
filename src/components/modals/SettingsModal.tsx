// App settings modal for default reminder and calendar preferences.

import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import type { UserSettings } from '../../types/subscription';
import { CALENDAR_DURATION_OPTIONS } from '../../utils/subscriptionFormHelpers';
import { TimePickerModal } from '../pickers/TimePickerModal';
import { SpringModal } from './SpringModal';

interface Props {
  visible: boolean;
  settings: UserSettings;
  saving: boolean;
  onSave: (next: UserSettings) => void;
  onTestNotification: () => void;
  onClose: () => void;
}

export function SettingsModal({
  visible,
  settings,
  saving,
  onSave,
  onTestNotification,
  onClose,
}: Props) {
  const [draft, setDraft] = useState<UserSettings>(settings);
  const [activeTimeTarget, setActiveTimeTarget] = useState<'reminder' | 'calendar' | null>(null);

  // Reset unsaved edits whenever the modal is opened again
  useEffect(() => {
    if (visible) {
      setDraft(settings);
    }
  }, [visible, settings]);

  return (
    <SpringModal
      visible={visible}
      onRequestClose={onClose}
      cardStyle={styles.card}
      overlays={
        /* Reuse one time wheel modal for both reminder time and calendar start time */
        <TimePickerModal
          visible={activeTimeTarget !== null}
          value={
            activeTimeTarget === 'calendar' ? draft.defaultCalendarTime : draft.defaultReminderTime
          }
          title={
            activeTimeTarget === 'calendar'
              ? 'Default Calendar Start Time'
              : 'Default Reminder Time'
          }
          onSelect={(timeStr) => {
            if (activeTimeTarget === 'calendar') {
              setDraft((prev) => ({ ...prev, defaultCalendarTime: timeStr }));
            } else if (activeTimeTarget === 'reminder') {
              setDraft((prev) => ({ ...prev, defaultReminderTime: timeStr }));
            }
          }}
          onClose={() => setActiveTimeTarget(null)}
        />
      }
    >
      <Text style={styles.title}>App Settings</Text>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Reminders & Notifications</Text>

          <View style={styles.switchRow}>
            <View style={styles.labelCol}>
              <Text style={styles.label}>Enable all reminders</Text>
              <Text style={styles.hint}>
                Master toggle. Turning off pauses all scheduled alerts on this device.
              </Text>
            </View>
            <Switch
              value={draft.notificationsEnabled}
              onValueChange={(val) =>
                setDraft((prev) => ({ ...prev, notificationsEnabled: val }))
              }
            />
          </View>

          <TouchableOpacity
            style={[styles.pickerRow, !draft.notificationsEnabled && styles.dimmed]}
            onPress={() => setActiveTimeTarget('reminder')}
          >
            <Text style={styles.label}>Default reminder time</Text>
            <Text style={styles.valueBadge}>{draft.defaultReminderTime}</Text>
          </TouchableOpacity>

          <View style={styles.switchRow}>
            <View style={styles.labelCol}>
              <Text style={styles.label}>2-day pre-charge reminder</Text>
              <Text style={styles.hint}>
                Pre-enable billing reminders 2 days before each regular charge for new subs.
              </Text>
            </View>
            <Switch
              value={draft.defaultChargeReminder}
              onValueChange={(val) =>
                setDraft((prev) => ({ ...prev, defaultChargeReminder: val }))
              }
            />
          </View>

          <TouchableOpacity style={styles.testBtn} onPress={onTestNotification}>
            <Text style={styles.testBtnText}>Send 5s Test Notification</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Device Calendar Defaults</Text>

          <View style={styles.switchRow}>
            <View style={styles.labelCol}>
              <Text style={styles.label}>Sync new subscriptions</Text>
              <Text style={styles.hint}>
                Automatically pre-check calendar injection when adding a subscription.
              </Text>
            </View>
            <Switch
              value={draft.defaultSyncCalendar}
              onValueChange={(val) =>
                setDraft((prev) => ({ ...prev, defaultSyncCalendar: val }))
              }
            />
          </View>

          <TouchableOpacity
            style={[styles.pickerRow, draft.defaultCalendarDuration === 0 && styles.dimmed]}
            disabled={draft.defaultCalendarDuration === 0}
            onPress={() => setActiveTimeTarget('calendar')}
          >
            <Text style={styles.label}>Default event start time</Text>
            <Text style={styles.valueBadge}>
              {draft.defaultCalendarDuration === 0 ? 'All-day' : draft.defaultCalendarTime}
            </Text>
          </TouchableOpacity>

          <View style={styles.durationBlock}>
            <Text style={styles.label}>Default event duration</Text>
            <View style={styles.chipRow}>
              {CALENDAR_DURATION_OPTIONS.map((option) => {
                const active = draft.defaultCalendarDuration === option.value;
                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() =>
                      setDraft((prev) => ({ ...prev, defaultCalendarDuration: option.value }))
                    }
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Language</Text>
          <Text style={styles.hint}>
            English (Primary). A German / English language switch is planned for a future update.
          </Text>
        </View>
      </ScrollView>

      <View style={styles.footerRow}>
        <TouchableOpacity style={styles.cancelBtn} onPress={onClose} disabled={saving}>
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={() => onSave(draft)}
          disabled={saving}
        >
          <Text style={styles.saveBtnText}>{saving ? 'Saving...' : 'Save Settings'}</Text>
        </TouchableOpacity>
      </View>
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 18,
    gap: 12,
    maxHeight: '88%',
  },
  title: { color: '#f8fafc', fontSize: 20, fontWeight: '700' },
  scrollContent: { gap: 14, paddingBottom: 4 },
  section: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  sectionTitle: { color: '#38bdf8', fontSize: 13, fontWeight: '700', textTransform: 'uppercase' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  labelCol: { flex: 1, gap: 2 },
  label: { color: '#f8fafc', fontSize: 14, fontWeight: '600' },
  hint: { color: '#94a3b8', fontSize: 12, lineHeight: 16 },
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
  valueBadge: { color: '#38bdf8', fontSize: 15, fontWeight: '700' },
  durationBlock: { gap: 8 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#334155',
    alignItems: 'center',
  },
  chipActive: { backgroundColor: '#38bdf8' },
  chipText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#0f172a' },
  testBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  testBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  footerRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#334155',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtnText: { color: '#f8fafc', fontWeight: '600' },
  saveBtn: {
    flex: 1.5,
    backgroundColor: '#22c55e',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtnText: { color: '#052e16', fontWeight: '700' },
});
