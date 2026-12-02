// Single virtualized infinite-scroll wheel column with subtle Android tick feedback.

import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
} from 'react-native';
import {
  WHEEL_HEIGHT,
  WHEEL_ITEM_HEIGHT,
  WHEEL_PADDING,
  buildLoopedWheelData,
  getCenteredWheelIndex,
  getNearestWheelIndex,
  shouldRecenterWheelIndex,
  wrapWheelValue,
} from '../../utils/timeWheel';

const TICK_THROTTLE_MS = 35;

interface Props {
  count: number;
  initialValue: number;
  onChange: (nextValue: number) => void;
  onReady?: () => void;
  accessibilityLabel?: string;
}

interface WheelRowProps {
  item: number;
  index: number;
  onPress: (index: number) => void;
}

const WheelRow = memo(function WheelRow({ item, index, onPress }: WheelRowProps) {
  return (
    <Pressable style={styles.item} onPress={() => onPress(index)}>
      <Text style={styles.itemText}>{String(item).padStart(2, '0')}</Text>
    </Pressable>
  );
});

export const TimeWheelColumn = memo(function TimeWheelColumn({
  count,
  initialValue,
  onChange,
  onReady,
  accessibilityLabel,
}: Props) {
  const data = useMemo(() => buildLoopedWheelData(count), [count]);
  const initialIndex = useMemo(
    () => getCenteredWheelIndex(initialValue, count),
    [initialValue, count]
  );
  const initialOffset = initialIndex * WHEEL_ITEM_HEIGHT;

  const listRef = useRef<FlatList<number>>(null);
  const layoutHandledRef = useRef(false);
  const readyRef = useRef(false);
  const currentValueRef = useRef(wrapWheelValue(initialValue, count));
  const lastOffsetRef = useRef(initialOffset);
  const lastScrollTimeRef = useRef(0);
  const lastTickTimeRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isMomentumRef = useRef(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearSettleTimer, [clearSettleTimer]);

  // Align once while hidden behind the preview so Android always lands on the exact initial time
  const handleLayout = useCallback(() => {
    if (layoutHandledRef.current) return;
    layoutHandledRef.current = true;
    listRef.current?.scrollToOffset({ offset: initialOffset, animated: false });
    lastOffsetRef.current = initialOffset;
    requestAnimationFrame(() => {
      readyRef.current = true;
      onReady?.();
    });
  }, [initialOffset, onReady]);

  // Tiny 10ms tick on Android; skipped on iOS since it only supports a long fixed buzz
  const triggerScrollTick = useCallback(() => {
    if (Platform.OS !== 'android') return;
    const now = Date.now();
    if (now - lastTickTimeRef.current < TICK_THROTTLE_MS) return;
    lastTickTimeRef.current = now;
    try {
      Vibration.vibrate(10);
    } catch {}
  }, []);

  const emitIfChanged = useCallback(
    (nextVal: number) => {
      if (nextVal !== currentValueRef.current) {
        currentValueRef.current = nextVal;
        if (readyRef.current) {
          triggerScrollTick();
        }
        onChange(nextVal);
      }
    },
    [onChange, triggerScrollTick]
  );

  // Only re-center when completely stopped near the outer edge so fast flings feel uninterrupted
  const recenterIfNearEdge = useCallback(
    (offsetY: number) => {
      const rawIndex = getNearestWheelIndex(offsetY, data.length);
      const nextVal = wrapWheelValue(rawIndex, count);
      emitIfChanged(nextVal);

      if (shouldRecenterWheelIndex(rawIndex, count)) {
        const centeredOffset = getCenteredWheelIndex(nextVal, count) * WHEEL_ITEM_HEIGHT;
        lastOffsetRef.current = centeredOffset;
        listRef.current?.scrollToOffset({ offset: centeredOffset, animated: false });
      }
    },
    [count, data.length, emitIfChanged]
  );

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetY = event.nativeEvent.contentOffset.y;
      lastOffsetRef.current = offsetY;
      lastScrollTimeRef.current = Date.now();

      const index = getNearestWheelIndex(offsetY, data.length);
      emitIfChanged(wrapWheelValue(index, count));
    },
    [count, data.length, emitIfChanged]
  );

  const handleScrollBeginDrag = useCallback(() => {
    clearSettleTimer();
    isDraggingRef.current = true;
    isMomentumRef.current = false;
  }, [clearSettleTimer]);

  const handleMomentumScrollBegin = useCallback(() => {
    clearSettleTimer();
    isMomentumRef.current = true;
  }, [clearSettleTimer]);

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      clearSettleTimer();
      isDraggingRef.current = false;
      isMomentumRef.current = false;
      recenterIfNearEdge(event.nativeEvent.contentOffset.y);
    },
    [clearSettleTimer, recenterIfNearEdge]
  );

  // Fallback if the user stops dragging dead-still with no momentum near an edge
  const handleScrollEndDrag = useCallback(() => {
    isDraggingRef.current = false;
    clearSettleTimer();
    settleTimerRef.current = setTimeout(() => {
      const idleMs = Date.now() - lastScrollTimeRef.current;
      if (!isDraggingRef.current && !isMomentumRef.current && idleMs >= 150) {
        recenterIfNearEdge(lastOffsetRef.current);
      }
    }, 220);
  }, [clearSettleTimer, recenterIfNearEdge]);

  const handlePressRow = useCallback(
    (index: number) => {
      clearSettleTimer();
      const nextVal = wrapWheelValue(index, count);
      emitIfChanged(nextVal);
      listRef.current?.scrollToOffset({ offset: index * WHEEL_ITEM_HEIGHT, animated: true });
    },
    [clearSettleTimer, count, emitIfChanged]
  );

  const getItemLayout = useCallback(
    (_: ArrayLike<number> | null | undefined, index: number) => ({
      length: WHEEL_ITEM_HEIGHT,
      offset: WHEEL_ITEM_HEIGHT * index,
      index,
    }),
    []
  );

  const renderItem = useCallback(
    ({ item, index }: { item: number; index: number }) => (
      <WheelRow item={item} index={index} onPress={handlePressRow} />
    ),
    [handlePressRow]
  );

  return (
    <FlatList
      ref={listRef}
      data={data}
      keyExtractor={(_, index) => String(index)}
      renderItem={renderItem}
      getItemLayout={getItemLayout}
      initialScrollIndex={initialIndex}
      showsVerticalScrollIndicator={false}
      snapToInterval={WHEEL_ITEM_HEIGHT}
      snapToAlignment="start"
      decelerationRate="fast"
      nestedScrollEnabled
      overScrollMode="never"
      removeClippedSubviews={false}
      scrollEventThrottle={32}
      initialNumToRender={9}
      maxToRenderPerBatch={20}
      windowSize={15}
      accessibilityLabel={accessibilityLabel}
      style={styles.list}
      contentContainerStyle={styles.content}
      onLayout={handleLayout}
      onScroll={handleScroll}
      onScrollBeginDrag={handleScrollBeginDrag}
      onScrollEndDrag={handleScrollEndDrag}
      onMomentumScrollBegin={handleMomentumScrollBegin}
      onMomentumScrollEnd={handleMomentumScrollEnd}
    />
  );
});

const styles = StyleSheet.create({
  list: {
    width: 96,
    height: WHEEL_HEIGHT,
    flexGrow: 0,
  },
  content: {
    paddingVertical: WHEEL_PADDING,
  },
  item: {
    height: WHEEL_ITEM_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemText: {
    color: '#f8fafc',
    fontSize: 30,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
});
