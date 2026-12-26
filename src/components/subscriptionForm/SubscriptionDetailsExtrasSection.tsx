// Optional cancellation URL, notes (FR-20), direct link launch (FR-26), and canceled contract end date (FR-21a).

import React from 'react';
import {
  Alert,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { sanitizeExternalUrl } from '../../utils/subscriptionMath';

interface Props {
  cancelUrl: string;
  notes: string;
  isCanceled: boolean;
  contractEndDate: string;
  onChangeCancelUrl: (value: string) => void;
  onChangeNotes: (value: string) => void;
  onPressContractEndDate: () => void;
  onClearContractEndDate: () => void;
}

export function SubscriptionDetailsExtrasSection({
  cancelUrl,
  notes,
  isCanceled,
  contractEndDate,
  onChangeCancelUrl,
  onChangeNotes,
  onPressContractEndDate,
  onClearContractEndDate,
}: Props) {
  const validUrl = sanitizeExternalUrl(cancelUrl);

  async function handleOpenCancelUrl() {
    if (!validUrl) {
      Alert.alert('Invalid URL', 'Enter a valid http:// or https:// cancellation page URL first.');
      return;
    }
    try {
      await Linking.openURL(validUrl);
    } catch {
      Alert.alert('Could Not Open Link', 'Unable to open this URL on your device.');
    }
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Cancellation Link & Notes</Text>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Cancellation page URL (optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="https://provider.com/account/cancel"
          placeholderTextColor="#94a3b8"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          value={cancelUrl}
          onChangeText={onChangeCancelUrl}
        />
        {validUrl && (
          <TouchableOpacity style={styles.linkBtn} onPress={handleOpenCancelUrl}>
            <Text style={styles.linkBtnText}>Open Cancellation Page ↗</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Notes (e.g. customer number)</Text>
        <TextInput
          style={[styles.input, styles.notesInput]}
          placeholder="Customer ID, login email, or cancellation info..."
          placeholderTextColor="#94a3b8"
          multiline
          textAlignVertical="top"
          value={notes}
          onChangeText={onChangeNotes}
        />
      </View>

      {isCanceled && (
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Contract end date (auto-archives after date)</Text>
          <View style={styles.endDateRow}>
            <TouchableOpacity
              style={[styles.pickerRow, { flex: 1 }]}
              onPress={onPressContractEndDate}
            >
              <Text style={styles.label}>Ends on</Text>
              <Text style={styles.valueBadge}>{contractEndDate || 'Not set'}</Text>
            </TouchableOpacity>
            {contractEndDate !== '' && (
              <TouchableOpacity style={styles.clearBtn} onPress={onClearContractEndDate}>
                <Text style={styles.clearBtnText}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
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
  sectionTitle: {
    color: '#38bdf8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  fieldGroup: { gap: 6 },
  fieldLabel: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    padding: 10,
    borderRadius: 8,
    fontSize: 14,
  },
  notesInput: { minHeight: 68 },
  linkBtn: {
    backgroundColor: '#1d4ed8',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  linkBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  endDateRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  pickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  label: { color: '#f8fafc', fontSize: 14, fontWeight: '600' },
  valueBadge: { color: '#38bdf8', fontSize: 14, fontWeight: '700' },
  clearBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
  },
  clearBtnText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
});
