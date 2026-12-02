// Reusable transparent modal wrapper with a bouncy spring-pop entrance and smooth exit.

import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, StyleProp, StyleSheet, ViewStyle } from 'react-native';

interface Props {
  visible: boolean;
  onRequestClose?: () => void;
  onExited?: () => void;
  backdropStyle?: StyleProp<ViewStyle>;
  cardStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
  overlays?: ReactNode;
}

export function SpringModal({
  visible,
  onRequestClose,
  onExited,
  backdropStyle,
  cardStyle,
  children,
  overlays,
}: Props) {
  const [rendered, setRendered] = useState(visible);
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;
  const onExitedRef = useRef(onExited);
  onExitedRef.current = onExited;

  // Mount immediately when opening so the spring animation runs on frame 0
  if (visible && !rendered) {
    setRendered(true);
  }

  useEffect(() => {
    if (visible) {
      backdropAnim.setValue(0);
      cardAnim.setValue(0);
      const enter = Animated.parallel([
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.spring(cardAnim, {
          toValue: 1,
          damping: 14,
          stiffness: 220,
          mass: 0.9,
          useNativeDriver: true,
        }),
      ]);
      enter.start();
      return () => enter.stop();
    }

    if (!rendered) return;

    // Keep the modal mounted briefly so it scales and fades out instead of disappearing abruptly
    const exit = Animated.parallel([
      Animated.timing(backdropAnim, {
        toValue: 0,
        duration: 130,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(cardAnim, {
        toValue: 0,
        duration: 140,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    exit.start(({ finished }) => {
      if (finished) {
        setRendered(false);
        onExitedRef.current?.();
      }
    });
    return () => exit.stop();
  }, [visible, rendered, backdropAnim, cardAnim]);

  const cardOpacity = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const cardScale = cardAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.84, 1],
  });

  return (
    <Modal visible={rendered} animationType="none" transparent onRequestClose={onRequestClose}>
      <Animated.View style={[styles.backdrop, backdropStyle, { opacity: backdropAnim }]}>
        <Animated.View
          style={[cardStyle, { opacity: cardOpacity, transform: [{ scale: cardScale }] }]}
        >
          {children}
        </Animated.View>
      </Animated.View>
      {overlays}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 18,
  },
});
