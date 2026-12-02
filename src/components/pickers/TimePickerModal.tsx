// Scrollable 24-hour time picker modal styled like the iPhone alarm wheel.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { formatHHMM, parseHHMM } from '../../utils/subscriptionMath';
import {
  WHEEL_HEIGHT,
  WHEEL_ITEM_HEIGHT,
  WHEEL_PADDING,
  getPreviewWheelValues,
} from '../../utils/timeWheel';
import { SpringModal } from '../modals/SpringModal';
import { TimeWheelColumn } from './TimeWheelColumn';

interface Props {
  visible: boolean;
  value: string;
  title?: string;
  onSelect: (timeStr: string) => void;
  onClose: () => void;
}

export function TimePickerModal({
  visible,
  value,
  title = 'Select Time',
  onSelect,
  onClose,
}: Props) {
  const [wasVisible, setWasVisible] = useState(visible);
  const [initialTime, setInitialTime] = useState(() => parseHHMM(value));
  const [hours, setHours] = useState(() => initialTime.hours);
  const [minutes, setMinutes] = useState(() => initialTime.minutes);
  const [mountWheels, setMountWheels] = useState(false);
  const [wheelsReady, setWheelsReady] = useState(false);
  const readyCountRef = useRef(0);

  // Snapshot initial hour/minute when opening so the modal pops in immediately with a static preview
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const parsed = parseHHMM(value);
      setInitialTime(parsed);
      setHours(parsed.hours);
      setMinutes(parsed.minutes);
      setMountWheels(false);
      setWheelsReady(false);
      readyCountRef.current = 0;
    }
  }

  // Defer mounting the FlatList wheels slightly so the spring entrance starts with zero tap lag
  useEffect(() => {
    if (!visible) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setMountWheels(true), 90);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, [visible]);

  const handleExited = useCallback(() => {
    setMountWheels(false);
    setWheelsReady(false);
    readyCountRef.current = 0;
  }, []);

  const handleColumnReady = useCallback(() => {
    readyCountRef.current += 1;
    if (readyCountRef.current >= 2) {
      setWheelsReady(true);
    }
  }, []);

  const previewHours = useMemo(
    () => getPreviewWheelValues(initialTime.hours, 24),
    [initialTime.hours]
  );
  const previewMinutes = useMemo(
    () => getPreviewWheelValues(initialTime.minutes, 60),
    [initialTime.minutes]
  );

  const formatted = formatHHMM(hours, minutes);

  return (
    <SpringModal
      visible={visible}
      onRequestClose={onClose}
      onExited={handleExited}
      backdropStyle={styles.backdrop}
      cardStyle={styles.card}
    >
      <Text style={styles.title}>{title}</Text>

      <View style={styles.headerRow}>
        <Text style={styles.colLabel}>Hour</Text>
        <View style={styles.colonSpacer} />
        <Text style={styles.colLabel}>Minute</Text>
      </View>

      <View style={styles.wheelFrame}>
        {/* Shared center bar keeps hours, colon, and minutes locked on the same horizontal line */}
        <View pointerEvents="none" style={styles.selectionBand} />

        {/* Lightweight 5-row preview renders on frame 0 while the modal pops in and wheels load */}
        {!wheelsReady && (
          <View pointerEvents="none" style={styles.previewLayer}>
            <View style={styles.previewCol}>
              {previewHours.map((num, idx) => (
                <View key={idx} style={styles.previewItem}>
                  <Text style={styles.previewText}>{String(num).padStart(2, '0')}</Text>
                </View>
              ))}
            </View>
            <View style={styles.colonWrap}>
              <Text style={styles.colon}>:</Text>
            </View>
            <View style={styles.previewCol}>
              {previewMinutes.map((num, idx) => (
                <View key={idx} style={styles.previewItem}>
                  <Text style={styles.previewText}>{String(num).padStart(2, '0')}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {mountWheels && (
          <View style={[styles.wheelsRow, !wheelsReady && styles.hiddenUntilReady]}>
            <TimeWheelColumn
              count={24}
              initialValue={initialTime.hours}
              onChange={setHours}
              onReady={handleColumnReady}
              accessibilityLabel="Hour"
            />
            <View pointerEvents="none" style={styles.colonWrap}>
              <Text style={styles.colon}>:</Text>
            </View>
            <TimeWheelColumn
              count={60}
              initialValue={initialTime.minutes}
              onChange={setMinutes}
              onReady={handleColumnReady}
              accessibilityLabel="Minute"
            />
          </View>
        )}

        {/* Stepped fade bands dim rows above and below center without per-row Animated overhead */}
        <View pointerEvents="none" style={[styles.fadeOuter, styles.fadeTopOuter]} />
        <View pointerEvents="none" style={[styles.fadeInner, styles.fadeTopInner]} />
        <View pointerEvents="none" style={[styles.fadeInner, styles.fadeBottomInner]} />
        <View pointerEvents="none" style={[styles.fadeOuter, styles.fadeBottomOuter]} />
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
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { padding: 20 },
  card: { backgroundColor: '#1e293b', borderRadius: 16, padding: 16, gap: 12 },
  title: { color: '#f8fafc', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  colLabel: {
    width: 96,
    textAlign: 'center',
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  colonSpacer: { width: 24 },
  wheelFrame: {
    height: WHEEL_HEIGHT,
    backgroundColor: '#0f172a',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCol: {
    width: 96,
    height: WHEEL_HEIGHT,
  },
  previewItem: {
    height: WHEEL_ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewText: {
    color: '#f8fafc',
    fontSize: 30,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  wheelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hiddenUntilReady: {
    opacity: 0,
  },
  selectionBand: {
    position: 'absolute',
    top: WHEEL_PADDING,
    left: 14,
    right: 14,
    height: WHEEL_ITEM_HEIGHT,
    borderRadius: 10,
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  colonWrap: {
    width: 24,
    height: WHEEL_ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colon: {
    color: '#38bdf8',
    fontSize: 28,
    fontWeight: '800',
    includeFontPadding: false,
  },
  fadeOuter: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: WHEEL_ITEM_HEIGHT,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  fadeInner: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: WHEEL_ITEM_HEIGHT,
    backgroundColor: 'rgba(15, 23, 42, 0.44)',
  },
  fadeTopOuter: { top: 0 },
  fadeTopInner: { top: WHEEL_ITEM_HEIGHT },
  fadeBottomInner: { bottom: WHEEL_ITEM_HEIGHT },
  fadeBottomOuter: { bottom: 0 },
  footerRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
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
