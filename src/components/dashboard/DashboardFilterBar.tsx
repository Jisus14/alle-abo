// Category filter pills, sort options, and Active/Archive toggle bar above the dashboard list (FR-23, FR-21b).

import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SUBSCRIPTION_CATEGORIES } from '../../constants/categories';
import type { CategoryFilter, SortOption } from '../../utils/subscriptionSummary';

interface Props {
  categoryFilter: CategoryFilter;
  sortBy: SortOption;
  showArchive: boolean;
  archivedCount: number;
  onChangeCategory: (category: CategoryFilter) => void;
  onChangeSort: (sort: SortOption) => void;
  onToggleArchive: () => void;
}

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'deadline', label: 'Deadline' },
  { id: 'nextBilling', label: 'Next Bill' },
  { id: 'priceDesc', label: 'Price ↓' },
  { id: 'name', label: 'Name' },
];

export function DashboardFilterBar({
  categoryFilter,
  sortBy,
  showArchive,
  archivedCount,
  onChangeCategory,
  onChangeSort,
  onToggleArchive,
}: Props) {
  return (
    <View style={styles.wrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        <TouchableOpacity
          style={[styles.catChip, categoryFilter === 'all' && styles.catChipActive]}
          onPress={() => onChangeCategory('all')}
        >
          <Text style={[styles.catText, categoryFilter === 'all' && styles.catTextActive]}>
            All
          </Text>
        </TouchableOpacity>
        {SUBSCRIPTION_CATEGORIES.map((cat) => {
          const active = categoryFilter === cat.id;
          return (
            <TouchableOpacity
              key={cat.id}
              style={[
                styles.catChip,
                active && { backgroundColor: cat.accentColor, borderColor: cat.accentColor },
              ]}
              onPress={() => onChangeCategory(cat.id)}
            >
              <Text style={[styles.catText, active && styles.catTextActive]}>{cat.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.bottomRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sortRow}
        >
          <Text style={styles.sortLabel}>Sort:</Text>
          {SORT_OPTIONS.map((opt) => {
            const active = sortBy === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                style={[styles.sortChip, active && styles.sortChipActive]}
                onPress={() => onChangeSort(opt.id)}
              >
                <Text style={[styles.sortText, active && styles.sortTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {(archivedCount > 0 || showArchive) && (
          <TouchableOpacity
            style={[styles.archiveBtn, showArchive && styles.archiveBtnActive]}
            onPress={onToggleArchive}
          >
            <Text style={[styles.archiveBtnText, showArchive && styles.archiveBtnTextActive]}>
              {showArchive ? 'Active' : `Archive (${archivedCount})`}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8, marginBottom: 10 },
  chipRow: { gap: 6, paddingRight: 4 },
  catChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  catChipActive: { backgroundColor: '#38bdf8', borderColor: '#38bdf8' },
  catText: { color: '#cbd5e1', fontSize: 12, fontWeight: '600' },
  catTextActive: { color: '#0f172a', fontWeight: '700' },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sortRow: { alignItems: 'center', gap: 6, paddingRight: 4 },
  sortLabel: { color: '#94a3b8', fontSize: 11, fontWeight: '700' },
  sortChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#1e293b',
  },
  sortChipActive: { backgroundColor: '#334155', borderWidth: 1, borderColor: '#38bdf8' },
  sortText: { color: '#94a3b8', fontSize: 11, fontWeight: '600' },
  sortTextActive: { color: '#f8fafc', fontWeight: '700' },
  archiveBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#334155',
  },
  archiveBtnActive: { backgroundColor: '#38bdf8' },
  archiveBtnText: { color: '#f8fafc', fontSize: 11, fontWeight: '700' },
  archiveBtnTextActive: { color: '#0f172a' },
});
