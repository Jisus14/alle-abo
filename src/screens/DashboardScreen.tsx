// Main subscription dashboard: loads local SQLite data first, then syncs with Firestore.

import React, { useEffect, useState } from 'react';
import {
  Alert,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { User } from 'firebase/auth';
import {
  DEFAULT_USER_SETTINGS,
  Subscription,
  UserSettings,
  logoutUser,
} from '../services/firebase';
import { getLocalSubscriptions, getLocalUserSettings } from '../services/localDb';
import { scheduleTestNotification, setupNotifications } from '../services/notifications';
import {
  deleteSubscriptionCompletely,
  eraseUserAccountAndLocalData,
  saveSubscriptionWithAlerts,
  syncUserDataFromCloud,
  toggleSubscriptionCanceledState,
  toggleSubscriptionNotifications,
  updateUserSettingsAndReminders,
} from '../services/subscriptionActions';
import { exportSubscriptionsCsv } from '../services/csvExport';
import { mapFirebaseError } from '../utils/subscriptionMath';
import { summarizeSubscriptions } from '../utils/subscriptionSummary';
import { CostSummaryCards } from '../components/dashboard/CostSummaryCards';
import { DashboardHeader } from '../components/dashboard/DashboardHeader';
import { SubscriptionCard } from '../components/dashboard/SubscriptionCard';
import { AccountModal } from '../components/modals/AccountModal';
import { SettingsModal } from '../components/modals/SettingsModal';
import {
  SubscriptionFormModal,
  SubscriptionFormValues,
} from '../components/subscriptionForm/SubscriptionFormModal';

interface Props {
  user: User;
  focusSubscriptionId?: string | null;
  onClearFocusSubscription?: () => void;
  onOpenPrivacy: () => void;
}

export function DashboardScreen({
  user,
  focusSubscriptionId,
  onClearFocusSubscription,
  onOpenPrivacy,
}: Props) {
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [formVisible, setFormVisible] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [savingForm, setSavingForm] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [syncNote, setSyncNote] = useState('');

  // Render cached SQLite data right away so the dashboard works offline, then sync cloud updates
  useEffect(() => {
    const localSettings = getLocalUserSettings(user.uid);
    setSettings(localSettings);
    setSubs(getLocalSubscriptions(user.uid));
    setupNotifications();
    setSyncNote('Syncing...');

    syncUserDataFromCloud(user.uid, localSettings).then((result) => {
      setSettings(result.settings);
      setSubs(result.subscriptions);
      setSyncNote(result.syncNote);
    });
  }, [user.uid]);

  // Open the edit form automatically when the user dismisses a reminder alert for a specific sub
  useEffect(() => {
    if (!focusSubscriptionId) return;
    const match = subs.find((item) => item.id === focusSubscriptionId);
    if (match) {
      setEditingSub(match);
      setFormVisible(true);
      onClearFocusSubscription?.();
    }
  }, [focusSubscriptionId, subs, onClearFocusSubscription]);

  function openAddModal() {
    setEditingSub(null);
    setFormVisible(true);
  }

  function openEditModal(sub: Subscription) {
    setEditingSub(sub);
    setFormVisible(true);
  }

  async function handleSaveSubscription(
    values: SubscriptionFormValues,
    existing: Subscription | null
  ) {
    setSavingForm(true);
    try {
      const result = await saveSubscriptionWithAlerts(user.uid, values, existing, settings);
      setSubs(result.subscriptions);
      setSyncNote(result.syncNote);
      setFormVisible(false);
      setEditingSub(null);
    } finally {
      setSavingForm(false);
    }
  }

  async function handleToggleSubNotifications(sub: Subscription) {
    const result = await toggleSubscriptionNotifications(user.uid, sub, settings);
    setSubs(result.subscriptions);
    setSyncNote(result.syncNote);
  }

  async function handleToggleCanceled(sub: Subscription) {
    const result = await toggleSubscriptionCanceledState(user.uid, sub, settings);
    setSubs(result.subscriptions);
    if (result.syncNote) setSyncNote(result.syncNote);
  }

  async function handleDeleteSubscription(sub: Subscription) {
    const result = await deleteSubscriptionCompletely(user.uid, sub);
    setSubs(result.subscriptions);
    if (result.syncNote) setSyncNote(result.syncNote);
  }

  async function handleSaveSettings(nextSettings: UserSettings) {
    setSavingSettings(true);
    try {
      setSettings(nextSettings);
      const result = await updateUserSettingsAndReminders(user.uid, nextSettings);
      setSubs(result.subscriptions);
      setSyncNote(result.syncNote);
      setSettingsModalOpen(false);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleExportCsv() {
    if (exportingCsv) return;
    setExportingCsv(true);
    try {
      await exportSubscriptionsCsv(subs);
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleDeleteAccount(password: string) {
    if (password.length < 6) {
      Alert.alert(
        'Password Required',
        'Enter your current password to confirm permanent deletion.'
      );
      return;
    }
    setDeleting(true);
    try {
      await eraseUserAccountAndLocalData(user, password, subs);
      setAccountModalOpen(false);
      Alert.alert(
        'Account Deleted',
        'Your account and all stored data have been permanently erased.'
      );
    } catch (err) {
      Alert.alert('Deletion Failed', mapFirebaseError(err));
    } finally {
      setDeleting(false);
    }
  }

  const summary = summarizeSubscriptions(subs);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style="light" />

      <DashboardHeader
        subtitle={syncNote || user.email || ''}
        remindersPaused={!settings.notificationsEnabled}
        onPressSettings={() => setSettingsModalOpen(true)}
        onPressAccount={() => setAccountModalOpen(true)}
      />

      <CostSummaryCards
        totalMonthly={summary.totalMonthly}
        totalYearly={summary.totalYearly}
        activeTrialCount={summary.activeTrialCount}
        trialPotentialMonthly={summary.trialPotentialMonthly}
      />

      <TouchableOpacity style={styles.addBtn} onPress={openAddModal}>
        <Text style={styles.addBtnText}>+ Add Subscription</Text>
      </TouchableOpacity>

      <SectionList
        sections={summary.sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No subscriptions yet. Tap &quot;+ Add Subscription&quot; to add your first one.
          </Text>
        }
        renderSectionHeader={({ section }) => (
          <Text style={styles.sectionHeader}>{section.title}</Text>
        )}
        renderItem={({ item }) => (
          <SubscriptionCard
            subscription={item}
            settings={settings}
            onPressCard={openEditModal}
            onToggleNotifications={handleToggleSubNotifications}
            onToggleCanceled={handleToggleCanceled}
            onDelete={handleDeleteSubscription}
          />
        )}
      />

      <SubscriptionFormModal
        visible={formVisible}
        initialSubscription={editingSub}
        settings={settings}
        saving={savingForm}
        onSave={handleSaveSubscription}
        onClose={() => {
          setFormVisible(false);
          setEditingSub(null);
        }}
      />

      <SettingsModal
        visible={settingsModalOpen}
        settings={settings}
        saving={savingSettings}
        onSave={handleSaveSettings}
        onTestNotification={scheduleTestNotification}
        onClose={() => setSettingsModalOpen(false)}
      />

      <AccountModal
        visible={accountModalOpen}
        email={user.email}
        deleting={deleting}
        exporting={exportingCsv}
        onOpenPrivacy={onOpenPrivacy}
        onExportCsv={handleExportCsv}
        onLogout={logoutUser}
        onDeleteAccount={handleDeleteAccount}
        onClose={() => setAccountModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', paddingHorizontal: 16, paddingTop: 12 },
  addBtn: {
    backgroundColor: '#22c55e',
    padding: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  addBtnText: { color: '#052e16', fontWeight: '700', fontSize: 15 },
  listContent: { paddingBottom: 32 },
  sectionHeader: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 6,
    marginBottom: 8,
  },
  empty: { color: '#94a3b8', textAlign: 'center', marginTop: 32, lineHeight: 20 },
});
