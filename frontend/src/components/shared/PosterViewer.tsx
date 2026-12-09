import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';

import ZoomableImage from '@/src/components/shared/ZoomableImage';
import { originalImageUrl } from '@/src/lib/tmdb';

const POSTER_ASPECT_RATIO = 2 / 3;

const POSTER_WIDTH_RATIO = 0.78;
const POSTER_MAX_HEIGHT_RATIO = 0.72;

const BLUR_INTENSITY = 60;

const OPEN_SPRING = { duration: 340, dampingRatio: 1 } as const;
const ENTER_SCALE = 0.88;

const EXIT_DURATION = 200;

const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 700;

const PAN_ACTIVATION_SLOP = 12;

const RELEASE_SPRING = { duration: 320, dampingRatio: 1 } as const;

interface PosterViewerProps {
  posterPath: string;
  onClose: () => void;
  onLongPress: (posterPath: string) => void;
}

export default function PosterViewer({
  posterPath,
  onClose,
  onLongPress,
}: PosterViewerProps): React.JSX.Element {
  const { width, height } = useWindowDimensions();
  const uri = originalImageUrl(posterPath) ?? undefined;

  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    progress.value = withSpring(1, OPEN_SPRING);
  }, [progress]);

  const close = useCallback((): void => {
    progress.value = withTiming(0, { duration: EXIT_DURATION }, (finished) => {
      if (finished) scheduleOnRN(onClose);
    });
  }, [onClose, progress]);

  const poster = useMemo(() => {
    const posterWidth = Math.min(
      width * POSTER_WIDTH_RATIO,
      height * POSTER_MAX_HEIGHT_RATIO * POSTER_ASPECT_RATIO,
    );
    return { width: posterWidth, height: posterWidth / POSTER_ASPECT_RATIO };
  }, [width, height]);

  const dismissGesture = Gesture.Pan()
    .enabled(!isZoomed)
    .maxPointers(1)
    .activeOffsetY([-PAN_ACTIVATION_SLOP, PAN_ACTIVATION_SLOP])
    .onUpdate((event) => {
      dragY.value = event.translationY;
    })
    .onEnd((event) => {
      const shouldDismiss =
        Math.abs(event.translationY) > DISMISS_DISTANCE ||
        Math.abs(event.velocityY) > DISMISS_VELOCITY;

      if (shouldDismiss) {
        progress.value = withTiming(0, { duration: EXIT_DURATION }, (finished) => {
          if (finished) scheduleOnRN(onClose);
        });
        return;
      }
      dragY.value = withSpring(0, RELEASE_SPRING);
    });

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  const posterStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: dragY.value },
      { scale: interpolate(progress.value, [0, 1], [ENTER_SCALE, 1]) },
    ],
  }));

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={close}
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.root}>
        <StatusBar style="light" />

        <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
          <BlurView
            intensity={BLUR_INTENSITY}
            tint="dark"
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Dismiss poster"
        />

        <Animated.View style={[styles.center, posterStyle]} pointerEvents="box-none">
          <GestureDetector gesture={dismissGesture}>
            <Animated.View style={poster}>
              <ZoomableImage
                uri={uri}
                filePath={posterPath}
                width={poster.width}
                height={poster.height}
                aspectRatio={POSTER_ASPECT_RATIO}
                onZoomChange={setIsZoomed}
                onLongPress={onLongPress}
              />
            </Animated.View>
          </GestureDetector>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
