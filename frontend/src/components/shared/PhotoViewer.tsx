import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import ZoomableImage from '@/src/components/shared/ZoomableImage';
import { Colors, FontFamily, LetterSpacing } from '@/src/lib/colors';
import { backdropUrl, type BackdropSize } from '@/src/lib/tmdb';
import type { TmdbImage } from '@/src/types/film.types';

const VIEWER_IMAGE_SIZE: BackdropSize = 'original';

const PREVIEW_IMAGE_SIZE: BackdropSize = 'w780';

const ENTER_DURATION = 220;
const EXIT_DURATION = 200;

const ENTER_SCALE = 0.94;

const DISMISS_DISTANCE = 120;
const DISMISS_VELOCITY = 800;

const PAN_ACTIVATION_SLOP = 12;

const UPWARD_DRAG_RESISTANCE = 0.3;

const PRESS_SPRING = { damping: 15, stiffness: 400 } as const;
const RELEASE_SPRING = { damping: 20, stiffness: 260 } as const;

interface PhotoViewerProps {
  images: TmdbImage[];
  initialIndex: number;
  onClose: () => void;
  onShare: (tmdbFilePath: string) => void;
}

export default function PhotoViewer({
  images,
  initialIndex,
  onClose,
  onShare,
}: PhotoViewerProps): React.JSX.Element {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(initialIndex);
  const [isZoomed, setIsZoomed] = useState(false);

  const progress = useSharedValue(0);
  const enterScale = useSharedValue(ENTER_SCALE);
  const dragY = useSharedValue(0);

  const widthRef = useRef(width);
  widthRef.current = width;

  useEffect(() => {
    progress.value = withTiming(1, { duration: ENTER_DURATION });
    enterScale.value = withTiming(1, { duration: ENTER_DURATION });
  }, [progress, enterScale]);

  const close = useCallback((): void => {
    progress.value = withTiming(0, { duration: EXIT_DURATION }, (finished) => {
      if (finished) scheduleOnRN(onClose);
    });
  }, [onClose, progress]);

  const handleMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>): void => {
      setIndex(Math.round(event.nativeEvent.contentOffset.x / widthRef.current));
    },
    [],
  );

  const renderItem = useCallback(
    ({ item }: { item: TmdbImage }): React.JSX.Element => (
      <ZoomableImage
        uri={backdropUrl(item.file_path, VIEWER_IMAGE_SIZE) ?? undefined}
        previewUri={backdropUrl(item.file_path, PREVIEW_IMAGE_SIZE) ?? undefined}
        filePath={item.file_path}
        width={width}
        height={height}
        aspectRatio={item.width / item.height}
        onZoomChange={setIsZoomed}
        onLongPress={onShare}
      />
    ),
    [width, height, onShare],
  );

  const getItemLayout = useCallback(
    (_data: ArrayLike<TmdbImage> | null | undefined, itemIndex: number) => ({
      length: width,
      offset: width * itemIndex,
      index: itemIndex,
    }),
    [width],
  );

  const dismissGesture = Gesture.Pan()
    .enabled(!isZoomed)
    .maxPointers(1)
    .activeOffsetY([-PAN_ACTIVATION_SLOP, PAN_ACTIVATION_SLOP])
    .failOffsetX([-PAN_ACTIVATION_SLOP, PAN_ACTIVATION_SLOP])
    .onUpdate((event) => {
      dragY.value =
        event.translationY < 0
          ? event.translationY * UPWARD_DRAG_RESISTANCE
          : event.translationY;
    })
    .onEnd((event) => {
      const shouldDismiss =
        event.translationY > DISMISS_DISTANCE ||
        event.velocityY > DISMISS_VELOCITY;

      if (shouldDismiss) {
        progress.value = withTiming(0, { duration: EXIT_DURATION }, (finished) => {
          if (finished) scheduleOnRN(onClose);
        });
        return;
      }
      dragY.value = withSpring(0, RELEASE_SPRING);
    });

  const fadeStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  const imageStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: dragY.value }, { scale: enterScale.value }],
  }));

  const current = images[index];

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
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.backdrop, fadeStyle]}
        />

        <GestureDetector gesture={dismissGesture}>
          <Animated.View style={styles.root}>
            <Animated.View style={[styles.root, imageStyle]}>
              <FlatList
                data={images}
                keyExtractor={(item) => item.file_path}
                horizontal
                pagingEnabled
                scrollEnabled={!isZoomed}
                showsHorizontalScrollIndicator={false}
                initialScrollIndex={initialIndex}
                getItemLayout={getItemLayout}
                onMomentumScrollEnd={handleMomentumEnd}
                renderItem={renderItem}
              />
            </Animated.View>

            <Animated.View
              style={[styles.topBar, { top: insets.top + 8 }, fadeStyle]}
            >
              <Pressable
                onPress={close}
                hitSlop={12}
                style={({ pressed }) => [
                  styles.iconButton,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={24} color={Colors.white} />
              </Pressable>

              <Text style={styles.counter}>
                {`${index + 1} / ${images.length}`}
              </Text>

              <ShareButton
                onPress={() => {
                  if (current) onShare(current.file_path);
                }}
              />
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

interface ShareButtonProps {
  onPress: () => void;
}

function ShareButton({ onPress }: ShareButtonProps): React.JSX.Element {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      onPressIn={() => {
        scale.value = withSpring(1.25, PRESS_SPRING);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, RELEASE_SPRING);
      }}
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel="Share or save image"
    >
      <Animated.View style={[styles.iconButton, animatedStyle]}>
        <Ionicons name="share-outline" size={22} color={Colors.white} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  backdrop: {
    backgroundColor: '#000',
  },
  topBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  pressed: {
    opacity: 0.7,
  },
  counter: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: Colors.white,
    letterSpacing: LetterSpacing.tight,
  },
});
