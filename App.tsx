// Root entry: manages auth routing, privacy modal, and full-screen reminder alerts.

import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth } from './src/services/firebase';
import { configureNotificationHandler } from './src/services/notifications';
import { AuthScreen } from './src/screens/AuthScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { PrivacyModal } from './src/components/modals/PrivacyModal';
import { ActiveAlert, FullScreenAlertModal } from './src/components/modals/FullScreenAlertModal';

configureNotificationHandler();

function extractSubscriptionId(data: Record<string, unknown> | undefined): string | undefined {
  return typeof data?.subscriptionId === 'string' ? data.subscriptionId : undefined;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [privacyVisible, setPrivacyVisible] = useState(false);
  const [activeAlert, setActiveAlert] = useState<ActiveAlert | null>(null);
  const [focusSubscriptionId, setFocusSubscriptionId] = useState<string | null>(null);
  // Remember the last handled alert id so foreground and tap listeners don't open the modal twice
  const lastHandledNotificationId = useRef<string | null>(null);
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
      lastHandledNotificationId.current = notification.request.identifier;
      const content = notification.request.content;
      setActiveAlert({
        title: content.title ?? 'Subscription Reminder',
        body: content.body ?? '',
        subscriptionId: extractSubscriptionId(content.data as Record<string, unknown> | undefined),
      });
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
      const id = response.notification.request.identifier;
      if (lastHandledNotificationId.current === id) return;
      lastHandledNotificationId.current = id;
      const content = response.notification.request.content;
      setActiveAlert({
        title: content.title ?? 'Subscription Reminder',
        body: content.body ?? '',
        subscriptionId: extractSubscriptionId(content.data as Record<string, unknown> | undefined),
      });
    });

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, []);

  // Catch notifications that launched the app from a killed state
  useEffect(() => {
    if (!lastResponse) return;
    const id = lastResponse.notification.request.identifier;
    if (lastHandledNotificationId.current === id) return;
    lastHandledNotificationId.current = id;
    const content = lastResponse.notification.request.content;
    setActiveAlert({
      title: content.title ?? 'Subscription Reminder',
      body: content.body ?? '',
      subscriptionId: extractSubscriptionId(content.data as Record<string, unknown> | undefined),
    });
  }, [lastResponse]);

  return (
    <SafeAreaProvider>
      {authLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#38bdf8" />
        </View>
      ) : user ? (
        <DashboardScreen
          user={user}
          focusSubscriptionId={focusSubscriptionId}
          onClearFocusSubscription={() => setFocusSubscriptionId(null)}
          onOpenPrivacy={() => setPrivacyVisible(true)}
        />
      ) : (
        <AuthScreen onOpenPrivacy={() => setPrivacyVisible(true)} />
      )}
      <PrivacyModal visible={privacyVisible} onClose={() => setPrivacyVisible(false)} />
      <FullScreenAlertModal
        alert={activeAlert}
        onDismiss={(subscriptionId) => {
          if (lastHandledNotificationId.current) {
            Notifications.dismissNotificationAsync(lastHandledNotificationId.current);
          }
          setActiveAlert(null);
          if (subscriptionId) {
            // Jump straight to editing the sub that triggered this reminder
            setFocusSubscriptionId(subscriptionId);
          }
        }}
      />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: '#0f172a', justifyContent: 'center', alignItems: 'center' },
});
