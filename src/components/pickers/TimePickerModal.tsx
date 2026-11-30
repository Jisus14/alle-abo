import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { formatHHMM, parseHHMM } from '../../utils/subscriptionMath';

interface Props {
  visible: boolean;
  value: string;
  title?: string;
  onSelect: (timeStr: string) => void;
  onClose: () => void;
}

const TIME_PRESETS = ['08:00', '09:00', '12:00', '18:00', '20:00'];

export function TimePickerModal({
  visible,
  value,
  title = 'Select Time',
  onSelect,
  onClose,
}: Props) {
  const initial = parseHHMM(value);
  const [hours, setHours] = useState(initial.hours);
  const [minutes, setMinutes] = useState(initial.minutes);

  useEffect(() => {
    if (visible) {
      const parsed = parseHHMM(value);
      setHours(parsed.hours);
      setMinutes(parsed.minutes);
    }
  }, [visible, value]);

  function adjustHours(delta: number) {
    setHours((prev) => (prev + delta + 24) % 24);
  }

  function adjustMinutes(delta: number) {
    setMinutes((prev) => (prev + delta + 60) % 60);
  }

  function applyPreset(preset: string) {
    const parsed = parseHHMM(preset);
    setHours(parsed.hours);
    setMinutes(parsed.minutes);
  }

  const formatted = formatHHMM(hours, minutes);

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>

          <View style={styles.presetRow}>
            {TIME_PRESETS.map((preset) => {
              const active = preset === formatted;
              return (
                <TouchableOpacity
                  key={preset}
                  style={[styles.presetBtn, active && styles.presetBtnActive]}
                  onPress={() => applyPreset(preset)}
                >
                  <Text style={[styles.presetText, active && styles.presetTextActive]}>
                    {preset}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.pickerRow}>
            <View style={styles.col}>
              <Text style={styles.colLabel}>Hour</Text>
              <TouchableOpacity style={styles.stepBtn} onPress={() => adjustHours(1)}>
                <Text style={styles.stepText}>+</Text>
              </TouchableOpacity>
              <Text style={styles.valueText}>{String(hours).padStart(2, '0')}</Text>
              <TouchableOpacity style={styles.stepBtn} onPress={() => adjustHours(-1)}>
                <Text style={styles.stepText}>−</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.colon}>:</Text>

            <View style={styles.col}>
              <Text style={styles.colLabel}>Minute</Text>
              <TouchableOpacity style={styles.stepBtn} onPress={() => adjustMinutes(5)}>
                <Text style={styles.stepText}>+5</Text>
              </TouchableOpacity>
              <Text style={styles.valueText}>{String(minutes).padStart(2, '0')}</Text>
              <TouchableOpacity style={styles.stepBtn} onPress={() => adjustMinutes(-5)}>
                <Text style={styles.stepText}>−5</Text>
              </TouchableOpacity>
              <View style={styles.fineRow}>
                <TouchableOpacity style={styles.fineBtn} onPress={() => adjustMinutes(-1)}>
                  <Text style={styles.fineText}>−1m</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.fineBtn} onPress={() => adjustMinutes(1)}>
                  <Text style={styles.fineText}>+1m</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={styles.footerRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => {
                onSelect(formatted);
                onClose();
              }}
            >
              <Text style={styles.confirmText}>Set {formatted}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: '#1e293b', borderRadius: 14, padding: 16, gap: 14 },
  title: { color: '#f8fafc', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  presetRow: { flexDirection: 'row', gap: 6 },
  presetBtn: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  presetBtnActive: { backgroundColor: '#38bdf8' },
  presetText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  presetTextActive: { color: '#0f172a' },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingVertical: 4,
  },
  col: { alignItems: 'center', gap: 8, width: 104 },
  colLabel: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  stepBtn: {
    width: '100%',
    backgroundColor: '#0f172a',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  stepText: { color: '#38bdf8', fontSize: 18, fontWeight: '700' },
  valueText: { color: '#f8fafc', fontSize: 34, fontWeight: '800' },
  colon: { color: '#94a3b8', fontSize: 32, fontWeight: '800', marginBottom: 14 },
  fineRow: { flexDirection: 'row', gap: 6, width: '100%' },
  fineBtn: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  fineText: { color: '#cbd5e1', fontSize: 11, fontWeight: '700' },
  footerRow: { flexDirection: 'row', gap: 10 },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#334155',
    padding: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelText: { color: '#f8fafc', fontWeight: '600' },
  confirmBtn: {
    flex: 1.4,
    backgroundColor: '#22c55e',
    padding: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmText: { color: '#052e16', fontWeight: '700' },
});
