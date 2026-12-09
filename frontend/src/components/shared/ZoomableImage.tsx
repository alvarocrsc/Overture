import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  clamp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Image } from 'expo-image';

import { LONG_PRESS_DELAY } from '@/src/lib/colors';

const MIN_SCALE = 1;
const MAX_SCALE = 4;

const DOUBLE_TAP_SCALE = 2.5;

const ZOOMED_THRESHOLD = 1.01;

const OVERSHOOT_RESISTANCE = 0.25;

const ZOOM_SPRING = { duration: 300, dampingRatio: 1 } as const;

const FALLBACK_ASPECT_RATIO = 16 / 9;

interface ZoomableImageProps {
  uri: string | undefined;
  previewUri?: string | undefined;
  filePath?: string;
  width: number;
  height: number;
  aspectRatio: number;
  onZoomChange: (isZoomed: boolean) => void;
  onLongPress?: (filePath: string) => void;
}

function offsetLimit(rendered: number, container: number, scale: number): number {
  'worklet';
  return Math.max((rendered * scale - container) / 2, 0);
}

function resistPastBounds(value: number): number {
  'worklet';
  if (value > MAX_SCALE) {
    return MAX_SCALE + (value - MAX_SCALE) * OVERSHOOT_RESISTANCE;
  }
  if (value < MIN_SCALE) {
    return MIN_SCALE - (MIN_SCALE - value) * OVERSHOOT_RESISTANCE;
  }
  return value;
}

function ZoomableImage({
  uri,
  previewUri,
  filePath,
  width,
  height,
  aspectRatio,
  onZoomChange,
  onLongPress,
}: ZoomableImageProps): React.JSX.Element {
  const scale = useSharedValue(MIN_SCALE);
  const savedScale = useSharedValue(MIN_SCALE);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const zoomedShared = useSharedValue(false);

  const [isZoomed, setIsZoomed] = useState(false);

  const rendered = useMemo(() => {
    const ratio =
      Number.isFinite(aspectRatio) && aspectRatio > 0
        ? aspectRatio
        : FALLBACK_ASPECT_RATIO;
    return ratio > width / height
      ? { width, height: width / ratio }
      : { width: height * ratio, height };
  }, [aspectRatio, width, height]);

  const handleZoomChange = useCallback(
    (zoomed: boolean): void => {
      setIsZoomed(zoomed);
      onZoomChange(zoomed);
    },
    [onZoomChange],
  );

  const setZoomed = (zoomed: boolean): void => {
    'worklet';
    if (zoomed === zoomedShared.value) return;
    zoomedShared.value = zoomed;
    scheduleOnRN(handleZoomChange, zoomed);
  };

  const limitsFor = (
    value: number,
  ): { x: number; y: number } => {
    'worklet';
    return {
      x: offsetLimit(rendered.width, width, value),
      y: offsetLimit(rendered.height, height, value),
    };
  };

  const resetZoom = (): void => {
    'worklet';
    scale.value = withSpring(MIN_SCALE, ZOOM_SPRING);
    translateX.value = withSpring(0, ZOOM_SPRING);
    translateY.value = withSpring(0, ZOOM_SPRING);
    savedScale.value = MIN_SCALE;
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
    setZoomed(false);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((event) => {
      scale.value = resistPastBounds(savedScale.value * event.scale);
      const limits = limitsFor(scale.value);
      translateX.value = clamp(translateX.value, -limits.x, limits.x);
      translateY.value = clamp(translateY.value, -limits.y, limits.y);
      setZoomed(scale.value > ZOOMED_THRESHOLD);
    })
    .onEnd(() => {
      const settled = clamp(scale.value, MIN_SCALE, MAX_SCALE);
      if (settled < ZOOMED_THRESHOLD) {
        resetZoom();
        return;
      }
      const limits = limitsFor(settled);
      const nextX = clamp(translateX.value, -limits.x, limits.x);
      const nextY = clamp(translateY.value, -limits.y, limits.y);
      scale.value = withSpring(settled, ZOOM_SPRING);
      translateX.value = withSpring(nextX, ZOOM_SPRING);
      translateY.value = withSpring(nextY, ZOOM_SPRING);
      savedScale.value = settled;
      savedTranslateX.value = nextX;
      savedTranslateY.value = nextY;
      setZoomed(true);
    });

  const pan = Gesture.Pan()
    .enabled(isZoomed)
    .onUpdate((event) => {
      const limits = limitsFor(scale.value);
      translateX.value = clamp(
        savedTranslateX.value + event.translationX,
        -limits.x,
        limits.x,
      );
      translateY.value = clamp(
        savedTranslateY.value + event.translationY,
        -limits.y,
        limits.y,
      );
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((event) => {
      if (zoomedShared.value) {
        resetZoom();
        return;
      }
      const limits = limitsFor(DOUBLE_TAP_SCALE);
      const nextX = clamp(
        (width / 2 - event.x) * (DOUBLE_TAP_SCALE - 1),
        -limits.x,
        limits.x,
      );
      const nextY = clamp(
        (height / 2 - event.y) * (DOUBLE_TAP_SCALE - 1),
        -limits.y,
        limits.y,
      );
      scale.value = withSpring(DOUBLE_TAP_SCALE, ZOOM_SPRING);
      translateX.value = withSpring(nextX, ZOOM_SPRING);
      translateY.value = withSpring(nextY, ZOOM_SPRING);
      savedScale.value = DOUBLE_TAP_SCALE;
      savedTranslateX.value = nextX;
      savedTranslateY.value = nextY;
      setZoomed(true);
    });

  const longPress = Gesture.LongPress()
    .minDuration(LONG_PRESS_DELAY)
    .onStart(() => {
      if (onLongPress && filePath !== undefined) {
        scheduleOnRN(onLongPress, filePath);
      }
    });

  // Race, not Exclusive: Exclusive holds the long press until the double tap
  // fails, and a held finger only fails it after the tap's 500 ms timeout.
  const gesture = Gesture.Simultaneous(
    pinch,
    pan,
    Gesture.Race(doubleTap, longPress),
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[{ width, height }, animatedStyle]}
        accessibilityRole="image"
        accessibilityLabel="Title image. Double tap to zoom, long press to share or save."
      >
        <Image
          source={{ uri }}
          placeholder={previewUri ? { uri: previewUri } : null}
          placeholderContentFit="contain"
          style={styles.image}
          contentFit="contain"
          transition={150}
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
  },
});

export default React.memo(ZoomableImage);
