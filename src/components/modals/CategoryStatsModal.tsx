// Monthly expenses per category chart modal with proportional bars (FR-30).

import React, { useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { Subscription, SubscriptionCategory } from '../../types/subscription';
import { computeCategoryBreakdown } from '../../utils/subscriptionSummary';
import { SpringModal } from './SpringModal';

interface Props {
  visible: boolean;
  subscriptions: Subscription[];
  onSelectCategory: (category: SubscriptionCategory) => void;
  onClose: () => void;
}

export function CategoryStatsModal({
  visible,
  subscriptions,
  onSelectCategory,
  onClose,
}: Props) {
  const pendingCategoryRef = useRef<SubscriptionCategory | null>(null);

  const breakdown = useMemo(
    () => computeCategoryBreakdown(subscriptions),
    [subscriptions]
  );
  const totalMonthly = useMemo(
    () => breakdown.reduce((sum, item) => sum + item.monthlyTotal, 0),
    [breakdown]
  );
  const totalYearly = totalMonthly * 12;

  function handleSelectCategory(category: SubscriptionCategory) {
    pendingCategoryRef.current = category;
    onClose();
  }

  return (
    <SpringModal
      visible={visible}
      onRequestClose={onClose}
      onExited={() => {
        const nextCategory = pendingCategoryRef.current;
        pendingCategoryRef.current = null;
        if (nextCategory) {
          onSelectCategory(nextCategory);
        }
      }}
      cardStyle={styles.card}
    >
      <Text style={styles.title}>Expenses by Category</Text>

      <View style={styles.summaryRow}>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Monthly Active Spend</Text>
          <Text style={styles.summaryValue}>€{totalMonthly.toFixed(2)}</Text>
        </View>
        <View style={styles.summaryBox}>
          <Text style={styles.summaryLabel}>Annual Estimate</Text>
          <Text style={styles.summaryValue}>€{totalYearly.toFixed(2)}</Text>
        </View>
      </View>

      <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent}>
        {breakdown.length === 0 ? (
          <Text style={styles.emptyText}>
            No active paid subscriptions yet. Add one to see your spending breakdown by category.
          </Text>
        ) : (
          breakdown.map((item) => {
            const barWidthPct = Math.max(4, Math.round(item.percentage));
            return (
              <TouchableOpacity
                key={item.category}
                style={styles.rowCard}
                onPress={() => handleSelectCategory(item.category)}
              >
                <View style={styles.rowTop}>
                  <View style={styles.labelGroup}>
                    <View style={[styles.dot, { backgroundColor: item.accentColor }]} />
                    <Text style={styles.catLabel}>{item.label}</Text>
                    <Text style={styles.countText}>
                      {item.count} {item.count === 1 ? 'sub' : 'subs'}
                    </Text>
                  </View>
                  <Text style={styles.amountText}>
                    €{item.monthlyTotal.toFixed(2)}/mo ({item.percentage.toFixed(1)}%)
                  </Text>
                </View>

                <View style={styles.track}>
                  <View
                    style={[
                      styles.bar,
                      {
                        width: `${barWidthPct}%`,
                        backgroundColor: item.accentColor,
                      },
                    ]}
                  />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      <Text style={styles.hintText}>Tap a category to filter your dashboard list.</Text>

      <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
        <Text style={styles.closeBtnText}>Close</Text>
      </TouchableOpacity>
    </SpringModal>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 18,
    gap: 12,
    maxHeight: '88%',
  },
  title: { color: '#f8fafc', fontSize: 20, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryBox: { flex: 1, backgroundColor: '#0f172a', padding: 12, borderRadius: 10 },
  summaryLabel: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  summaryValue: { color: '#38bdf8', fontSize: 18, fontWeight: '700', marginTop: 2 },
  listScroll: { maxHeight: 320 },
  listContent: { gap: 10 },
  emptyText: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 24,
    lineHeight: 20,
  },
  rowCard: {
    backgroundColor: '#0f172a',
    padding: 12,
    borderRadius: 10,
    gap: 8,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  labelGroup: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  catLabel: { color: '#f8fafc', fontSize: 14, fontWeight: '700' },
  countText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  amountText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  track: {
    height: 8,
    backgroundColor: '#1e293b',
    borderRadius: 4,
    overflow: 'hidden',
  },
  bar: {
    height: 8,
    borderRadius: 4,
  },
  hintText: { color: '#94a3b8', fontSize: 11, textAlign: 'center' },
  closeBtn: {
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  closeBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
