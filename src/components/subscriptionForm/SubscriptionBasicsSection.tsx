// Basic subscription fields: name, Euro price, billing cycle, category (FR-19), and free-trial toggle.

import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SUBSCRIPTION_CATEGORIES } from '../../constants/categories';
import { ProviderPreset, filterProviderPresets } from '../../constants/providers';
import type { Cycle, SubscriptionCategory } from '../../types/subscription';
import { BILLING_CYCLES } from '../../utils/subscriptionFormHelpers';

interface Props {
  isEdit: boolean;
  name: string;
  price: string;
  cycle: Cycle;
  category: SubscriptionCategory;
  isTrial: boolean;
  onSelectProvider: (preset: ProviderPreset) => void;
  onChangeName: (value: string) => void;
  onChangePrice: (value: string) => void;
  onChangeCycle: (value: Cycle) => void;
  onChangeCategory: (value: SubscriptionCategory) => void;
  onToggleTrial: (value: boolean) => void;
}

export function SubscriptionBasicsSection({
  isEdit,
  name,
  price,
  cycle,
  category,
  isTrial,
  onSelectProvider,
  onChangeName,
  onChangePrice,
  onChangeCycle,
  onChangeCategory,
  onToggleTrial,
}: Props) {
  const providerMatches = isEdit ? [] : filterProviderPresets(name);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Subscription Details</Text>
      {!isEdit && providerMatches.length > 0 && (
        <View style={styles.providerBlock}>
          <Text style={styles.fieldLabel}>Quick fill provider (optional)</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.categoryScroll}
          >
            {providerMatches.map((preset) => (
              <TouchableOpacity
                key={preset.id}
                style={styles.providerChip}
                onPress={() => onSelectProvider(preset)}
              >
                <Text style={styles.providerChipText}>{preset.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      <View style={styles.row}>
        <TextInput
          style={[styles.input, { flex: 2 }]}
          placeholder="Name (e.g. Netflix)"
          placeholderTextColor="#94a3b8"
          value={name}
          onChangeText={onChangeName}
        />
        <TextInput
          style={[styles.input, { flex: 1 }]}
          placeholder={isTrial ? 'After €' : 'Price €'}
          placeholderTextColor="#94a3b8"
          keyboardType="decimal-pad"
          value={price}
          onChangeText={onChangePrice}
        />
      </View>

      <View style={styles.chipRow}>
        {BILLING_CYCLES.map((cycleOption) => (
          <TouchableOpacity
            key={cycleOption}
            style={[styles.chip, cycle === cycleOption && styles.chipActive]}
            onPress={() => onChangeCycle(cycleOption)}
          >
            <Text style={[styles.chipText, cycle === cycleOption && styles.chipTextActive]}>
              {cycleOption}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.categoryBlock}>
        <Text style={styles.fieldLabel}>Category</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {SUBSCRIPTION_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryChip,
                  active && { backgroundColor: cat.accentColor, borderColor: cat.accentColor },
                ]}
                onPress={() => onChangeCategory(cat.id)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.switchRow}>
        <View style={styles.labelCol}>
          <Text style={styles.label}>This is a free trial</Text>
          <Text style={styles.hint}>
            Set the date you&apos;ll start getting charged and get reminded beforehand.
          </Text>
        </View>
        <Switch value={isTrial} onValueChange={onToggleTrial} />
      </View>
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
  row: { flexDirection: 'row', gap: 8 },
  input: {
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    padding: 10,
    borderRadius: 8,
    fontSize: 14,
  },
  chipRow: { flexDirection: 'row', gap: 6 },
  chip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 6,
    backgroundColor: '#334155',
    alignItems: 'center',
  },
  chipActive: { backgroundColor: '#38bdf8' },
  chipText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#0f172a' },
  categoryBlock: { gap: 6 },
  providerBlock: { gap: 6 },
  providerChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  providerChipText: { color: '#e0f2fe', fontSize: 12, fontWeight: '600' },
  fieldLabel: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  categoryScroll: { gap: 6, paddingRight: 4 },
  categoryChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#1e293b',
    borderWidth: 1,
    borderColor: '#334155',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  labelCol: { flex: 1, gap: 2 },
  label: { color: '#f8fafc', fontSize: 14, fontWeight: '600' },
  hint: { color: '#94a3b8', fontSize: 12, lineHeight: 16 },
});
