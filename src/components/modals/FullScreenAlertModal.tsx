// Full-screen reminder overlay with vibration until the user acknowledges the alert.

import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';

export interface ActiveAlert {
  title: string;
  body: string;
  subscriptionId?: string;
}

interface Props {
  alert: ActiveAlert | null;
  onDismiss: (subscriptionId?: string) => void;
}

export function FullScreenAlertModal({ alert, onDismiss }: Props) {
  const visible = !!alert;
  const [rendered, setRendered] = useState(visible);
  const [displayAlert, setDisplayAlert] = useState<ActiveAlert | null>(alert);
  const anim = useRef(new Animated.Value(0)).current;

  if (visible && !rendered) {
    setRendered(true);
  }
  if (alert && alert !== displayAlert) {
    setDisplayAlert(alert);
  }

  // Android supports looping vibration; iOS only supports a single finite pattern
  useEffect(() => {
    if (alert) {
      if (Platform.OS === 'android') {
        Vibration.vibrate([0, 500, 300, 500, 300], true);
      } else {
        Vibration.vibrate([500, 500, 500]);
      }
    } else {
      Vibration.cancel();
    }
    return () => {
      Vibration.cancel();
    };
  }, [alert]);

  useEffect(() => {
    if (visible) {
      anim.setValue(0);
      const enter = Animated.spring(anim, {
        toValue: 1,
        damping: 14,
        stiffness: 220,
        mass: 0.9,
        useNativeDriver: true,
      });
      enter.start();
      return () => enter.stop();
    }

    if (!rendered) return;
    const exit = Animated.timing(anim, {
      toValue: 0,
      duration: 140,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    });
    exit.start(({ finished }) => {
      if (finished) {
        setRendered(false);
        setDisplayAlert(null);
      }
    });
    return () => exit.stop();
  }, [visible, rendered, anim]);

  const opacity = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.88, 1],
  });

  return (
    // Ignore hardware back press so the alert isn't dismissed by accident
    <Modal visible={rendered} animationType="none" transparent statusBarTranslucent onRequestClose={() => {}}>
      <Animated.View style={[styles.screen, { opacity }]}>
        <Animated.View style={[styles.content, { transform: [{ scale }] }]}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>SUBSCRIPTION REMINDER</Text>
          </View>
          <Text style={styles.title}>{displayAlert?.title ?? 'Deadline Alert'}</Text>
          <Text style={styles.body}>{displayAlert?.body ?? ''}</Text>
          <TouchableOpacity
            style={styles.dismissBtn}
            onPress={() => {
              Vibration.cancel();
              onDismiss(displayAlert?.subscriptionId);
            }}
          >
            <Text style={styles.dismissBtnText}>Got It — Review Subscription</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#7f1d1d',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  content: {
    width: '100%',
    alignItems: 'center',
    gap: 20,
  },
  badge: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 12, letterSpacing: 1.2 },
  title: { color: '#fff', fontSize: 30, fontWeight: '800', textAlign: 'center' },
  body: { color: '#fee2e2', fontSize: 17, textAlign: 'center', lineHeight: 24 },
  dismissBtn: {
    marginTop: 24,
    backgroundColor: '#fff',
    paddingVertical: 16,
    paddingHorizontal: 28,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
  },
  dismissBtnText: { color: '#7f1d1d', fontSize: 16, fontWeight: '800' },
});
