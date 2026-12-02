// Date inputs for either free-trial schedule or regular billing with optional deadline tracking.

import React from 'react';
import { StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';

interface Props {
  isTrial: boolean;
  trackCancellation: boolean;
  trialEndDate: string;
  nextBillingDate: string;
  renewalDate: string;
  noticeDays: string;
  minTermMonths: string;
  effectiveDeadlineYMD: string;
  onPressTrialEndDate: () => void;
  onPressNextBillingDate: () => void;
  onPressRenewalDate: () => void;
  onChangeNoticeDays: (value: string) => void;
  onChangeMinTermMonths: (value: string) => void;
  onToggleTrackCancellation: (value: boolean) => void;
}

export function SubscriptionDatesSection({
  isTrial,
  trackCancellation,
  trialEndDate,
  nextBillingDate,
  renewalDate,
  noticeDays,
  minTermMonths,
  effectiveDeadlineYMD,
  onPressTrialEndDate,
  onPressNextBillingDate,
  onPressRenewalDate,
  onChangeNoticeDays,
  onChangeMinTermMonths,
  onToggleTrackCancellation,
}: Props) {
  // Trials use a dedicated amber section focused on the first-charge date
  if (isTrial) {
    return (
      <View style={[styles.section, styles.trialSection]}>
        <Text style={[styles.sectionTitle, styles.trialTitle]}>Free Trial Schedule</Text>

        <TouchableOpacity style={styles.pickerRow} onPress={onPressTrialEndDate}>
          <Text style={styles.label}>Charged on (Trial ends)</Text>
          <Text style={styles.valueBadge}>{trialEndDate}</Text>
        </TouchableOpacity>

        <View style={styles.row}>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Notice period (days)</Text>
            <TextInput
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#94a3b8"
              keyboardType="number-pad"
              value={noticeDays}
              onChangeText={onChangeNoticeDays}
            />
          </View>
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Min. term after (months)</Text>
            <TextInput
              style={styles.input}
              placeholder="Optional"
              placeholderTextColor="#94a3b8"
              keyboardType="number-pad"
              value={minTermMonths}
              onChangeText={onChangeMinTermMonths}
            />
          </View>
        </View>

        <Text style={styles.previewText}>Cancel before: {effectiveDeadlineYMD}</Text>
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Billing & Tracking</Text>

      <TouchableOpacity style={styles.pickerRow} onPress={onPressNextBillingDate}>
        <Text style={styles.label}>Next billing date</Text>
        <Text style={styles.valueBadge}>{nextBillingDate}</Text>
      </TouchableOpacity>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Minimum contract term (months)</Text>
        <TextInput
          style={styles.input}
          placeholder="Optional (e.g. 12)"
          placeholderTextColor="#94a3b8"
          keyboardType="number-pad"
          value={minTermMonths}
          onChangeText={onChangeMinTermMonths}
        />
      </View>

      <View style={styles.divider} />

      <View style={styles.switchRow}>
        <View style={styles.labelCol}>
          <Text style={styles.label}>Track cancellation deadline</Text>
          <Text style={styles.hint}>
            {trackCancellation
              ? 'Calculates cancel-by deadline and enables reminders & calendar sync.'
              : 'Tracker only — tracks cost & next billing without a cancel-by date.'}
          </Text>
        </View>
        <Switch value={trackCancellation} onValueChange={onToggleTrackCancellation} />
      </View>

      {trackCancellation && (
        <>
          <TouchableOpacity style={styles.pickerRow} onPress={onPressRenewalDate}>
            <Text style={styles.label}>Contract renewal date</Text>
            <Text style={styles.valueBadge}>{renewalDate}</Text>
          </TouchableOpacity>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Notice period (days)</Text>
            <TextInput
              style={styles.input}
              placeholder="14"
              placeholderTextColor="#94a3b8"
              keyboardType="number-pad"
              value={noticeDays}
              onChangeText={onChangeNoticeDays}
            />
          </View>

          <Text style={styles.previewText}>Cancellation deadline: {effectiveDeadlineYMD}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    padding: 12,
    gap: 10,
  },
  trialSection: {
    borderWidth: 1,
    borderColor: '#b45309',
  },
  sectionTitle: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  trialTitle: {
    color: '#fbbf24',
  },
  divider: {
    height: 1,
    backgroundColor: '#1e293b',
    marginVertical: 2,
  },
  row: { flexDirection: 'row', gap: 8 },
  fieldGroup: { flex: 1, gap: 4 },
  fieldLabel: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    padding: 10,
    borderRadius: 8,
    fontSize: 14,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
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
  valueBadge: { color: '#38bdf8', fontSize: 14, fontWeight: '700' },
  previewText: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
});
