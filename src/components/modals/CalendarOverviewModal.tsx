// Monthly in-app calendar showing billing dates, cancellation deadlines, and trial end dates (FR-29).

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { Subscription } from '../../types/subscription';
import {
  CalendarDayEvent,
  buildMonthSubscriptionEvents,
  computeMonthBillingTotal,
} from '../../utils/calendarEvents';
import {
  CALENDAR_MONTHS,
  CALENDAR_WEEKDAYS,
  buildMonthCalendarWeeks,
  formatCalendarCellYMD,
} from '../../utils/calendarGrid';
import { formatLocalYMD } from '../../utils/subscriptionMath';
import { SpringModal } from './SpringModal';

interface Props {
  visible: boolean;
  subscriptions: Subscription[];
  onSelectSubscription: (subscription: Subscription) => void;
  onClose: () => void;
}

function getEventKindLabel(event: CalendarDayEvent): string {
  switch (event.kind) {
    case 'billing':
      return 'Billing';
    case 'deadline':
      return 'Cancel deadline';
    case 'trialEnd':
      return 'Trial ends';
  }
}

export function CalendarOverviewModal({
  visible,
  subscriptions,
  onSelectSubscription,
  onClose,
}: Props) {
  const todayYMD = formatLocalYMD(new Date());
  const now = new Date();

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDateYMD, setSelectedDateYMD] = useState(todayYMD);
  const pendingSubRef = useRef<Subscription | null>(null);

  useEffect(() => {
    if (visible) {
      const current = new Date();
      setViewYear(current.getFullYear());
      setViewMonth(current.getMonth());
      setSelectedDateYMD(formatLocalYMD(current));
    }
  }, [visible]);

  const eventsByDay = useMemo(
    () => buildMonthSubscriptionEvents(subscriptions, viewYear, viewMonth),
    [subscriptions, viewYear, viewMonth]
  );
  const monthTotal = useMemo(() => computeMonthBillingTotal(eventsByDay), [eventsByDay]);
  const weeks = useMemo(
    () => buildMonthCalendarWeeks(viewYear, viewMonth),
    [viewYear, viewMonth]
  );
  const selectedEvents = eventsByDay.get(selectedDateYMD) ?? [];

  function shiftMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  function shiftYear(delta: number) {
    setViewYear((prev) => prev + delta);
  }

  function jumpToToday() {
    const current = new Date();
    setViewYear(current.getFullYear());
    setViewMonth(current.getMonth());
    setSelectedDateYMD(formatLocalYMD(current));
  }

  function handlePressEvent(sub: Subscription) {
    pendingSubRef.current = sub;
    onClose();
  }

  return (
    <SpringModal
      visible={visible}
      onRequestClose={onClose}
      onExited={() => {
        const nextSub = pendingSubRef.current;
        pendingSubRef.current = null;
        if (nextSub) {
          onSelectSubscription(nextSub);
        }
      }}
      backdropStyle={styles.backdrop}
      cardStyle={styles.card}
    >
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Calendar Overview</Text>
          <Text style={styles.subtitle}>
            €{monthTotal.toFixed(2)} due in {CALENDAR_MONTHS[viewMonth]}
          </Text>
        </View>
        <TouchableOpacity style={styles.todayBtn} onPress={jumpToToday}>
          <Text style={styles.todayBtnText}>Today</Text>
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
              const dayEvents = eventsByDay.get(dateStr) ?? [];
              const hasBilling = dayEvents.some((e) => e.kind === 'billing');
              const hasDeadlineOrTrial = dayEvents.some(
                (e) => e.kind === 'deadline' || e.kind === 'trialEnd'
              );
              const selected = dateStr === selectedDateYMD;
              const isToday = dateStr === todayYMD;
              return (
                <TouchableOpacity
                  key={dateStr}
                  style={[
                    styles.cell,
                    isToday && !selected && styles.cellToday,
                    selected && styles.cellSelected,
                  ]}
                  onPress={() => setSelectedDateYMD(dateStr)}
                >
                  <Text style={[styles.cellText, selected && styles.cellTextSelected]}>{day}</Text>
                  <View style={styles.dotRow}>
                    {hasBilling && (
                      <View
                        style={[
                          styles.dot,
                          styles.billingDot,
                          selected && styles.billingDotSelected,
                        ]}
                      />
                    )}
                    {hasDeadlineOrTrial && <View style={[styles.dot, styles.deadlineDot]} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, styles.billingDot]} />
          <Text style={styles.legendText}>Billing</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, styles.deadlineDot]} />
          <Text style={styles.legendText}>Deadline / Trial</Text>
        </View>
      </View>

      <ScrollView style={styles.eventsScroll} contentContainerStyle={styles.eventsContent}>
        {selectedEvents.length === 0 ? (
          <Text style={styles.emptyText}>
            No billing or deadline events on {selectedDateYMD}.
          </Text>
        ) : (
          selectedEvents.map((event) => (
            <TouchableOpacity
              key={event.key}
              style={styles.eventRow}
              onPress={() => handlePressEvent(event.subscription)}
            >
              <View
                style={[
                  styles.eventIndicator,
                  event.kind === 'billing' ? styles.billingDot : styles.deadlineDot,
                ]}
              />
              <View style={styles.eventInfo}>
                <Text style={styles.eventName}>{event.subscription.name}</Text>
                <Text style={styles.eventKind}>{getEventKindLabel(event)}</Text>
              </View>
              {(event.kind === 'billing' || event.kind === 'trialEnd') && (
                <Text style={styles.eventAmount}>€{event.amount.toFixed(2)}</Text>
              )}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
        <Text style={styles.closeBtnText}>Close</Text>
      </TouchableOpacity>
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.75)', padding: 14 },
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 16,
    gap: 10,
    maxHeight: '92%',
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerText: { gap: 2 },
  title: { color: '#f8fafc', fontSize: 19, fontWeight: '700' },
  subtitle: { color: '#38bdf8', fontSize: 12, fontWeight: '600' },
  todayBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  todayBtnText: { color: '#38bdf8', fontSize: 12, fontWeight: '700' },
  navRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  navGroup: { flexDirection: 'row', gap: 6 },
  navBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#0f172a',
    borderRadius: 8,
  },
  navText: { color: '#f8fafc', fontSize: 18, fontWeight: '700' },
  monthLabel: { color: '#f8fafc', fontSize: 15, fontWeight: '700' },
  weeksContainer: { gap: 3 },
  weekRow: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  cell: {
    flex: 1,
    aspectRatio: 1.05,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    gap: 2,
  },
  cellToday: { borderWidth: 1, borderColor: '#38bdf8' },
  cellSelected: { backgroundColor: '#38bdf8' },
  cellText: { color: '#f8fafc', fontSize: 13, fontWeight: '500' },
  cellTextSelected: { color: '#0f172a', fontWeight: '700' },
  dotRow: { flexDirection: 'row', gap: 3, height: 6, alignItems: 'center' },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  billingDot: { backgroundColor: '#38bdf8' },
  billingDotSelected: { backgroundColor: '#0f172a' },
  deadlineDot: { backgroundColor: '#ef4444' },
  legendRow: { flexDirection: 'row', gap: 14, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  eventsScroll: { maxHeight: 165, backgroundColor: '#0f172a', borderRadius: 10 },
  eventsContent: { padding: 10, gap: 8 },
  emptyText: { color: '#94a3b8', fontSize: 12, textAlign: 'center', paddingVertical: 14 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
  },
  eventIndicator: { width: 8, height: 8, borderRadius: 4 },
  eventInfo: { flex: 1 },
  eventName: { color: '#f8fafc', fontSize: 13, fontWeight: '700' },
  eventKind: { color: '#94a3b8', fontSize: 11 },
  eventAmount: { color: '#38bdf8', fontSize: 13, fontWeight: '700' },
  closeBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
