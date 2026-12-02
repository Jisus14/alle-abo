import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  subtitle: string;
  remindersPaused: boolean;
  onPressSettings: () => void;
  onPressAccount: () => void;
}

export function DashboardHeader({
  subtitle,
  remindersPaused,
  onPressSettings,
  onPressAccount,
}: Props) {
  return (
    <View style={styles.header}>
      <View>
        <Text style={styles.title}>Alle Abo</Text>
        <Text style={styles.syncBadge}>
          {subtitle}
          {remindersPaused ? ' • Reminders Paused' : ''}
        </Text>
      </View>
      <View style={styles.headerBtns}>
        <TouchableOpacity style={styles.settingsBtn} onPress={onPressSettings}>
          <Text style={styles.headerBtnText}>Settings</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.accountBtn} onPress={onPressAccount}>
          <Text style={styles.headerBtnText}>Account</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerBtns: { flexDirection: 'row', gap: 8 },
  title: { fontSize: 26, fontWeight: '700', color: '#f8fafc' },
  syncBadge: { color: '#94a3b8', fontSize: 11, marginTop: 2 },
  settingsBtn: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 8,
  },
  accountBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 8,
  },
  headerBtnText: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
