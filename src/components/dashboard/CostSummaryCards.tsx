import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface Props {
  totalMonthly: number;
  totalYearly: number;
  activeTrialCount: number;
  trialPotentialMonthly: number;
}

export function CostSummaryCards({
  totalMonthly,
  totalYearly,
  activeTrialCount,
  trialPotentialMonthly,
}: Props) {
  return (
    <>
      <View style={styles.summaryRow}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Monthly Total</Text>
          <Text style={styles.summaryValue}>€{totalMonthly.toFixed(2)}</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Annual Total</Text>
          <Text style={styles.summaryValue}>€{totalYearly.toFixed(2)}</Text>
        </View>
      </View>

      {activeTrialCount > 0 && (
        <View style={styles.trialSummaryBanner}>
          <Text style={styles.trialSummaryText}>
            {activeTrialCount} active free {activeTrialCount === 1 ? 'trial' : 'trials'} (+€
            {trialPotentialMonthly.toFixed(2)}/mo if not canceled)
          </Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  summaryBox: { flex: 1, backgroundColor: '#1e293b', padding: 12, borderRadius: 10 },
  summaryLabel: { color: '#94a3b8', fontSize: 12 },
  summaryValue: { color: '#38bdf8', fontSize: 20, fontWeight: '700', marginTop: 2 },
  trialSummaryBanner: {
    backgroundColor: '#451a03',
    borderWidth: 1,
    borderColor: '#b45309',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  trialSummaryText: { color: '#fde68a', fontSize: 12, fontWeight: '600' },
});
