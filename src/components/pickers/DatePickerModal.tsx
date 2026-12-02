// Custom month-grid date picker with quick-jump buttons.

import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  CALENDAR_MONTHS,
  CALENDAR_WEEKDAYS,
  buildMonthCalendarWeeks,
  formatCalendarCellYMD,
} from '../../utils/calendarGrid';
import {
  formatLocalYMD,
  isValidYMD,
  parseLocalDateTime,
  shiftYMD,
} from '../../utils/subscriptionMath';
import { SpringModal } from '../modals/SpringModal';

interface Props {
  visible: boolean;
  value: string;
  title?: string;
  onSelect: (dateStr: string) => void;
  onClose: () => void;
}

function resolveInitialYMD(str: string): string {
  return isValidYMD(str) ? str : formatLocalYMD(new Date());
}

export function DatePickerModal({
  visible,
  value,
  title = 'Select Date',
  onSelect,
  onClose,
}: Props) {
  const todayYMD = formatLocalYMD(new Date());
  const initialYMD = resolveInitialYMD(value);
  // Parse dates at local noon so month/year jumps don't drift across DST boundaries
  const initialDate = parseLocalDateTime(initialYMD, '12:00');

  const [draftDate, setDraftDate] = useState(initialYMD);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (visible) {
      const nextYMD = resolveInitialYMD(value);
      const parsed = parseLocalDateTime(nextYMD, '12:00');
      setDraftDate(nextYMD);
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  }, [visible, value]);

  const weeks = buildMonthCalendarWeeks(viewYear, viewMonth);

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  function shiftYear(delta: number) {
    setViewYear((prev) => prev + delta);
  }

  function jumpToDate(targetYMD: string) {
    const parsed = parseLocalDateTime(targetYMD, '12:00');
    if (isNaN(parsed.getTime())) return;
    setDraftDate(targetYMD);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
  }

  function applyQuickJump(offset: { days?: number; months?: number; years?: number }) {
    jumpToDate(shiftYMD(draftDate, offset));
  }

  return (
    <SpringModal
      visible={visible}
      onRequestClose={onClose}
      backdropStyle={styles.backdrop}
      cardStyle={styles.card}
    >
      <Text style={styles.title}>{title}</Text>

          <View style={styles.quickRow}>
            <TouchableOpacity style={styles.quickBtn} onPress={() => jumpToDate(todayYMD)}>
              <Text style={styles.quickText}>Today</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickBtn} onPress={() => applyQuickJump({ days: 14 })}>
              <Text style={styles.quickText}>+14d</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickBtn} onPress={() => applyQuickJump({ months: 1 })}>
              <Text style={styles.quickText}>+1m</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickBtn} onPress={() => applyQuickJump({ months: 3 })}>
              <Text style={styles.quickText}>+3m</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickBtn} onPress={() => applyQuickJump({ years: 1 })}>
              <Text style={styles.quickText}>+1y</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.navRow}>
            <View style={styles.navGroup}>
              <TouchableOpacity style={styles.navBtn} onPress={() => shiftYear(-1)}>
                <Text style={styles.navText}>«</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.navBtn} onPress={() => shiftMonth(-1)}>
                <Text style={styles.navText}>‹</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.monthLabel}>
              {CALENDAR_MONTHS[viewMonth]} {viewYear}
            </Text>
            <View style={styles.navGroup}>
              <TouchableOpacity style={styles.navBtn} onPress={() => shiftMonth(1)}>
                <Text style={styles.navText}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.navBtn} onPress={() => shiftYear(1)}>
                <Text style={styles.navText}>»</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.weekRow}>
            {CALENDAR_WEEKDAYS.map((weekday) => (
              <Text key={weekday} style={styles.weekday}>
                {weekday}
              </Text>
            ))}
          </View>

          <View style={styles.weeksContainer}>
            {weeks.map((week, weekIndex) => (
              <View key={`week-${weekIndex}`} style={styles.weekRow}>
                {week.map((day, dayIndex) => {
                  if (!day) {
                    return <View key={`empty-${weekIndex}-${dayIndex}`} style={styles.cell} />;
                  }
                  const dateStr = formatCalendarCellYMD(viewYear, viewMonth, day);
                  const selected = dateStr === draftDate;
                  const isToday = dateStr === todayYMD;
                  return (
                    <TouchableOpacity
                      key={dateStr}
                      style={[
                        styles.cell,
                        isToday && !selected && styles.cellToday,
                        selected && styles.cellSelected,
                      ]}
                      onPress={() => setDraftDate(dateStr)}
                    >
                      <Text style={[styles.cellText, selected && styles.cellTextSelected]}>
                        {day}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>

          <View style={styles.footerRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => {
                onSelect(draftDate);
                onClose();
              }}
            >
              <Text style={styles.confirmText}>Select {draftDate}</Text>
            </TouchableOpacity>
          </View>
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { padding: 20 },
  card: { backgroundColor: '#1e293b', borderRadius: 14, padding: 16, gap: 12 },
  title: { color: '#f8fafc', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  quickRow: { flexDirection: 'row', gap: 6 },
  quickBtn: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 7,
    borderRadius: 6,
    alignItems: 'center',
  },
  quickText: { color: '#38bdf8', fontSize: 12, fontWeight: '700' },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navGroup: { flexDirection: 'row', gap: 6 },
  navBtn: { paddingHorizontal: 11, paddingVertical: 4, backgroundColor: '#0f172a', borderRadius: 8 },
  navText: { color: '#f8fafc', fontSize: 18, fontWeight: '700' },
  monthLabel: { color: '#f8fafc', fontSize: 15, fontWeight: '700' },
  weeksContainer: { gap: 4 },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  cell: { flex: 1, aspectRatio: 1, justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  cellToday: { borderWidth: 1, borderColor: '#38bdf8' },
  cellSelected: { backgroundColor: '#38bdf8' },
  cellText: { color: '#f8fafc', fontSize: 14, fontWeight: '500' },
  cellTextSelected: { color: '#0f172a', fontWeight: '700' },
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
    flex: 1.6,
    backgroundColor: '#22c55e',
    padding: 11,
    borderRadius: 8,
    alignItems: 'center',
  },
  confirmText: { color: '#052e16', fontWeight: '700' },
});
