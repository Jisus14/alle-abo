// Confirmation modal when marking a subscription canceled, allowing optional contract end date (FR-21a/b).

import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import type { Subscription } from '../../types/subscription';
import { formatLocalYMD } from '../../utils/subscriptionMath';
import { DatePickerModal } from '../pickers/DatePickerModal';
import { SpringModal } from './SpringModal';

interface Props {
  subscription: Subscription | null;
  onConfirm: (subscription: Subscription, contractEndDate: string | null) => void;
  onClose: () => void;
}

export function CancelContractModal({ subscription, onConfirm, onClose }: Props) {
  const [hasEndDate, setHasEndDate] = useState(true);
  const [endDate, setEndDate] = useState(formatLocalYMD(new Date()));
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  useEffect(() => {
    if (subscription) {
      setHasEndDate(true);
      setEndDate(
        subscription.contractEndDate ||
          subscription.renewalDate ||
          formatLocalYMD(new Date())
      );
    }
  }, [subscription]);

  return (
    <SpringModal
      visible={!!subscription}
      onRequestClose={onClose}
      cardStyle={styles.card}
      overlays={
        <DatePickerModal
          visible={datePickerOpen}
          value={endDate}
          title="Contract End Date"
          onSelect={setEndDate}
          onClose={() => setDatePickerOpen(false)}
        />
      }
    >
      <Text style={styles.title}>Mark as Canceled</Text>
      <Text style={styles.subtitle}>
        {subscription
          ? `Stop alerts and cost tracking for "${subscription.name}".`
          : ''}
      </Text>

      <View style={styles.box}>
        <View style={styles.switchRow}>
          <View style={styles.labelCol}>
            <Text style={styles.label}>Set contract end date</Text>
            <Text style={styles.hint}>
              {hasEndDate
                ? 'Automatically moves into Archive once this date is reached.'
                : 'Stays in the Canceled section without auto-archiving.'}
            </Text>
          </View>
          <Switch value={hasEndDate} onValueChange={setHasEndDate} />
        </View>

        {hasEndDate && (
          <TouchableOpacity style={styles.pickerRow} onPress={() => setDatePickerOpen(true)}>
            <Text style={styles.label}>Contract ends on</Text>
            <Text style={styles.valueBadge}>{endDate}</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.footerRow}>
        <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
          <Text style={styles.cancelBtnText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.confirmBtn}
          onPress={() => {
            if (!subscription) return;
            onConfirm(subscription, hasEndDate ? endDate : null);
          }}
        >
          <Text style={styles.confirmBtnText}>Mark Canceled</Text>
        </TouchableOpacity>
      </View>
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#1e293b', borderRadius: 14, padding: 18, gap: 12 },
  title: { color: '#f8fafc', fontSize: 20, fontWeight: '700' },
  subtitle: { color: '#cbd5e1', fontSize: 13, lineHeight: 18 },
  box: { backgroundColor: '#0f172a', borderRadius: 10, padding: 12, gap: 10 },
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
    paddingVertical: 11,
    borderRadius: 8,
  },
  valueBadge: { color: '#38bdf8', fontSize: 14, fontWeight: '700' },
  footerRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#334155',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtnText: { color: '#f8fafc', fontWeight: '600' },
  confirmBtn: {
    flex: 1.5,
    backgroundColor: '#f59e0b',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmBtnText: { color: '#451a03', fontWeight: '700', fontSize: 14 },
});
