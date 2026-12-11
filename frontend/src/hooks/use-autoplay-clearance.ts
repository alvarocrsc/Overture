import { useEffect, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useSegments } from 'expo-router';
import type Animated from 'react-native-reanimated';
import {
  measure,
  useFrameCallback,
  useSharedValue,
  type AnimatedRef,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useOverlayNavigator } from '@/src/context/OverlayNavigatorContext';
import { TAB_BAR_BOTTOM_OFFSET, TAB_BAR_HEIGHT } from '@/src/lib/colors';
import { isBoxFullyClear } from '@/src/utils/viewport-visibility.utils';

interface AutoplayClearanceOptions {
  enabled: boolean;
  obstructedTop?: number;
}

export function useAutoplayClearance(
  playerRef: AnimatedRef<Animated.View>,
  { enabled, obstructedTop }: AutoplayClearanceOptions,
): boolean {
  const isFocused = useIsFocused();
  const segments = useSegments();
  const { stack } = useOverlayNavigator();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [clear, setClear] = useState(false);
  const lastClear = useSharedValue<boolean | null>(null);

  const coveredByOverlay = segments[0] === '(tabs)' && stack.length > 0;
  const watching = enabled && isFocused && !coveredByOverlay;

  const band = {
    top: obstructedTop ?? insets.top,
    bottom: windowHeight - insets.bottom - TAB_BAR_HEIGHT - TAB_BAR_BOTTOM_OFFSET,
    left: 0,
    right: windowWidth,
  };

  const frameCallback = useFrameCallback(() => {
    const measured = measure(playerRef);
    const nextClear =
      measured !== null &&
      isBoxFullyClear(
        { x: measured.pageX, y: measured.pageY, width: measured.width, height: measured.height },
        band,
      );
    if (nextClear !== lastClear.value) {
      lastClear.value = nextClear;
      scheduleOnRN(setClear, nextClear);
    }
  }, false);

  useEffect(() => {
    lastClear.value = null;
    setClear(false);
    frameCallback.setActive(watching);
  }, [frameCallback, watching, lastClear]);

  return watching && clear;
}
