// Shared sizing, preview values, and wrap-around math for the scrollable time wheel.

export const WHEEL_ITEM_HEIGHT = 44;
export const WHEEL_VISIBLE_ITEMS = 5;
export const WHEEL_HEIGHT = WHEEL_ITEM_HEIGHT * WHEEL_VISIBLE_ITEMS;
export const WHEEL_PADDING = WHEEL_ITEM_HEIGHT * Math.floor(WHEEL_VISIBLE_ITEMS / 2);

// Virtualized FlatList makes large cycle counts free, giving many uninterrupted loops on fast flicks
export function getWheelCycleCount(count: number): number {
  return count <= 24 ? 21 : 15;
}

export function getMiddleCycleIndex(count: number): number {
  return Math.floor(getWheelCycleCount(count) / 2);
}

export function buildLoopedWheelData(count: number): number[] {
  const safeCount = Math.max(1, Math.floor(count));
  const cycles = getWheelCycleCount(safeCount);
  return Array.from({ length: safeCount * cycles }, (_, i) => i % safeCount);
}

export function wrapWheelValue(rawIndex: number, count: number): number {
  const safeCount = Math.max(1, Math.floor(count));
  return ((Math.floor(rawIndex) % safeCount) + safeCount) % safeCount;
}

export function getCenteredWheelIndex(value: number, count: number): number {
  const safeCount = Math.max(1, Math.floor(count));
  return getMiddleCycleIndex(safeCount) * safeCount + wrapWheelValue(value, safeCount);
}

export function getNearestWheelIndex(offsetY: number, totalItems: number): number {
  if (totalItems <= 1) return 0;
  const raw = Math.round(offsetY / WHEEL_ITEM_HEIGHT);
  return Math.max(0, Math.min(totalItems - 1, raw));
}

// Only re-center when the user gets within 2 cycles of either edge
export function shouldRecenterWheelIndex(rawIndex: number, count: number): boolean {
  const safeCount = Math.max(1, Math.floor(count));
  const cycles = getWheelCycleCount(safeCount);
  const edgeBuffer = safeCount * 2;
  return rawIndex < edgeBuffer || rawIndex >= safeCount * cycles - edgeBuffer;
}

// Returns the 5 visible numbers centered on a value for the instant opening preview
export function getPreviewWheelValues(centerValue: number, count: number): number[] {
  const half = Math.floor(WHEEL_VISIBLE_ITEMS / 2);
  return Array.from({ length: WHEEL_VISIBLE_ITEMS }, (_, i) =>
    wrapWheelValue(centerValue + i - half, count)
  );
}
