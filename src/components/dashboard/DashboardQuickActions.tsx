// Primary add CTA and quick-access buttons for Calendar View (FR-29) and Category Stats (FR-30).

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  onPressAdd: () => void;
  onPressCalendar: () => void;
  onPressStats: () => void;
}

export function DashboardQuickActions({
  onPressAdd,
  onPressCalendar,
  onPressStats,
}: Props) {
  return (
    <View style={styles.wrapper}>
      <TouchableOpacity style={styles.addBtn} onPress={onPressAdd}>
        <Text style={styles.addBtnText}>+ Add Subscription</Text>
      </TouchableOpacity>
      <View style={styles.secondaryRow}>
        <TouchableOpacity style={styles.secondaryBtn} onPress={onPressCalendar}>
          <Text style={styles.secondaryBtnText}>Calendar View</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={onPressStats}>
          <Text style={styles.secondaryBtnText}>Category Stats</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8, marginBottom: 10 },
  addBtn: {
    backgroundColor: '#22c55e',
    padding: 13,
    borderRadius: 10,
    alignItems: 'center',
  },
  addBtnText: { color: '#052e16', fontWeight: '700', fontSize: 15 },
  secondaryRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryBtnText: { color: '#38bdf8', fontWeight: '700', fontSize: 13 },
});
