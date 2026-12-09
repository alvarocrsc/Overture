import React, { useCallback, useState } from 'react';
import { PixelRatio, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Image } from 'expo-image';

import CropCornerTint, { CROP_CORNER_TINT_SIZE } from '@/src/components/icons/CropCornerTint';
import CrossSmallIcon from '@/src/components/icons/CrossSmallIcon';
import GlassIconButton from '@/src/components/shared/GlassIconButton';
import {
  CROP_FRAME_BORDER_WIDTH,
  HINT_LINE_HEIGHT,
  REMOVE_BUTTON_INSET,
  REMOVE_BUTTON_SIZE,
  useBannerLayout,
} from '@/src/components/banner/banner-layout';
import { Colors, FontFamily, FontSize, Radius } from '@/src/lib/colors';
import { backdropUrlFromPath } from '@/src/lib/tmdb';
import {
  centeredCrop,
  clampTranslation,
  coverScale,
  cropToTransform,
  maxZoom,
  pickTmdbSize,
  rubberBand,
  toStoredCrop,
  transformToCrop,
  type FrameGeometry,
  type TmdbBannerSize,
} from '@/src/utils/banner-crop.utils';
import type { BannerSource, NormalizedCrop } from '@/src/types/profile.types';

const LAYER_FADE_MS = 150;
const DOUBLE_TAP_ZOOM = 2;
const DOUBLE_TAP_MS = 250;
const DOUBLE_TAP_MAX_DISTANCE = 10;
const ZOOMED_IN_THRESHOLD = 1.01;
const SETTLE_SPRING = { duration: 300, dampingRatio: 1 } as const;
const SIZE_RANK: Record<TmdbBannerSize, number> = { w780: 0, w1280: 1, original: 2 };

interface LoadedSizes {
  shown: TmdbBannerSize;
  previous: TmdbBannerSize;
}

function upgradeSizes(sizes: LoadedSizes, needed: TmdbBannerSize): LoadedSizes {
  return SIZE_RANK[needed] > SIZE_RANK[sizes.shown] ? { shown: needed, previous: sizes.shown } : sizes;
}

interface CropImageLayerProps {
  source: BannerSource;
  initialCrop: NormalizedCrop | null;
  containerWidth: number;
  containerHeight: number;
  frameWidth: number;
  frameHeight: number;
  onCropChange: (crop: NormalizedCrop) => void;
}

function CropImageLayer({
  source,
  initialCrop,
  containerWidth,
  containerHeight,
  frameWidth,
  frameHeight,
  onCropChange,
}: CropImageLayerProps): React.JSX.Element {
  const pixelRatio = PixelRatio.get();
  const geometry: FrameGeometry = {
    srcW: source.width,
    srcH: source.height,
    frameW: frameWidth,
    frameH: frameHeight,
  };
  const startCrop = initialCrop ?? centeredCrop(source.width, source.height);
  const start = cropToTransform({ ...geometry, crop: startCrop });
  const zoomLimit = maxZoom(geometry, pixelRatio);
  const baseScale = coverScale(source.width, source.height, frameWidth, frameHeight);
  const displayWidth = source.width * baseScale;
  const displayHeight = source.height * baseScale;
  const centerX = containerWidth / 2;
  const centerY = containerHeight / 2;

  const [sizes, setSizes] = useState<LoadedSizes>(() => ({
    shown: pickTmdbSize(frameWidth, startCrop, pixelRatio),
    previous: 'w780',
  }));

  const zoom = useSharedValue(start.zoom);
  const translateX = useSharedValue(start.tx);
  const translateY = useSharedValue(start.ty);
  const pinchStartZoom = useSharedValue(start.zoom);
  const pinchStartX = useSharedValue(start.tx);
  const pinchStartY = useSharedValue(start.ty);
  const focalStartX = useSharedValue(0);
  const focalStartY = useSharedValue(0);
  const panStartX = useSharedValue(start.tx);
  const panStartY = useSharedValue(start.ty);
  const pinchActive = useSharedValue(false);
  const pinchTouching = useSharedValue(false);
  const panTouching = useSharedValue(false);
  const moved = useSharedValue(false);

  const handleCropChange = useCallback(
    (crop: NormalizedCrop): void => {
      onCropChange(crop);
      const needed = pickTmdbSize(frameWidth, crop, pixelRatio);
      if (SIZE_RANK[needed] <= SIZE_RANK[sizes.shown]) return;
      void Image.prefetch(backdropUrlFromPath(source.filePath, needed), 'memory-disk').then((loaded) => {
        if (loaded) setSizes((current) => upgradeSizes(current, needed));
      });
    },
    [frameWidth, onCropChange, pixelRatio, sizes.shown, source.filePath],
  );

  const settle = (): void => {
    'worklet';
    const settledZoom = Math.min(Math.max(zoom.value, 1), zoomLimit);
    const ratio = settledZoom / zoom.value;
    const target = clampTranslation({
      ...geometry,
      zoom: settledZoom,
      tx: translateX.value * ratio,
      ty: translateY.value * ratio,
    });
    zoom.value = withSpring(target.zoom, SETTLE_SPRING);
    translateX.value = withSpring(target.tx, SETTLE_SPRING);
    translateY.value = withSpring(target.ty, SETTLE_SPRING);
    scheduleOnRN(handleCropChange, toStoredCrop(transformToCrop({ ...geometry, ...target })));
  };

  const settleWhenReleased = (): void => {
    'worklet';
    if (pinchTouching.value || panTouching.value || !moved.value) return;
    moved.value = false;
    settle();
  };

  const pinch = Gesture.Pinch()
    .onBegin(() => {
      pinchTouching.value = true;
    })
    .onStart((event) => {
      pinchTouching.value = true;
      pinchActive.value = true;
      pinchStartZoom.value = zoom.value;
      pinchStartX.value = translateX.value;
      pinchStartY.value = translateY.value;
      focalStartX.value = event.focalX - centerX;
      focalStartY.value = event.focalY - centerY;
    })
    .onUpdate((event) => {
      const nextZoom = rubberBand(pinchStartZoom.value * event.scale, 1, zoomLimit);
      const ratio = nextZoom / pinchStartZoom.value;
      zoom.value = nextZoom;
      translateX.value = event.focalX - centerX - (focalStartX.value - pinchStartX.value) * ratio;
      translateY.value = event.focalY - centerY - (focalStartY.value - pinchStartY.value) * ratio;
      moved.value = true;
    })
    .onFinalize(() => {
      pinchTouching.value = false;
      pinchActive.value = false;
      settleWhenReleased();
    });

  const pan = Gesture.Pan()
    .maxPointers(1)
    .onBegin(() => {
      panTouching.value = true;
    })
    .onStart(() => {
      panTouching.value = true;
      panStartX.value = translateX.value;
      panStartY.value = translateY.value;
    })
    .onUpdate((event) => {
      if (pinchActive.value) return;
      translateX.value = panStartX.value + event.translationX;
      translateY.value = panStartY.value + event.translationY;
      moved.value = true;
    })
    .onFinalize(() => {
      panTouching.value = false;
      settleWhenReleased();
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDistance(DOUBLE_TAP_MAX_DISTANCE)
    .onEnd((event, success) => {
      if (!success) return;
      const targetZoom = zoom.value > ZOOMED_IN_THRESHOLD ? 1 : Math.min(DOUBLE_TAP_ZOOM, zoomLimit);
      const ratio = targetZoom / zoom.value;
      const tapX = event.x - centerX;
      const tapY = event.y - centerY;
      const target = clampTranslation({
        ...geometry,
        zoom: targetZoom,
        tx: tapX - (tapX - translateX.value) * ratio,
        ty: tapY - (tapY - translateY.value) * ratio,
      });
      zoom.value = withTiming(target.zoom, { duration: DOUBLE_TAP_MS });
      translateX.value = withTiming(target.tx, { duration: DOUBLE_TAP_MS });
      translateY.value = withTiming(target.ty, { duration: DOUBLE_TAP_MS });
      scheduleOnRN(handleCropChange, toStoredCrop(transformToCrop({ ...geometry, ...target })));
    });

  const gesture = Gesture.Simultaneous(pinch, pan, doubleTap);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: zoom.value },
    ],
  }));

  return (
    <Animated.View
      entering={FadeIn.duration(LAYER_FADE_MS)}
      exiting={FadeOut.duration(LAYER_FADE_MS)}
      style={StyleSheet.absoluteFill}
    >
      <GestureDetector gesture={gesture}>
        <View
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Banner framing. Pinch to zoom, drag to reposition, double tap to zoom in or out."
        >
          <Animated.View
            style={[
              styles.image,
              {
                left: (containerWidth - displayWidth) / 2,
                top: (containerHeight - displayHeight) / 2,
                width: displayWidth,
                height: displayHeight,
              },
              imageStyle,
            ]}
          >
            <Image
              source={{ uri: backdropUrlFromPath(source.filePath, sizes.shown) }}
              placeholder={{ uri: backdropUrlFromPath(source.filePath, sizes.previous) }}
              placeholderContentFit="cover"
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={0}
            />
          </Animated.View>
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

interface BannerCropEditorProps {
  backdrop: BannerSource | null;
  initialCrop: NormalizedCrop | null;
  onCropChange: (crop: NormalizedCrop) => void;
  onRemove: () => void;
}

export default function BannerCropEditor({
  backdrop,
  initialCrop,
  onCropChange,
  onRemove,
}: BannerCropEditorProps): React.JSX.Element {
  const { editorWidth, editorHeight, frameWidth, frameHeight, frameLeft } = useBannerLayout();
  const cornerRight = frameLeft + frameWidth - CROP_CORNER_TINT_SIZE;

  return (
    <View>
      <View style={[styles.container, { width: editorWidth, height: editorHeight }]}>
        {backdrop ? (
          <CropImageLayer
            key={backdrop.filePath}
            source={backdrop}
            initialCrop={initialCrop}
            containerWidth={editorWidth}
            containerHeight={editorHeight}
            frameWidth={frameWidth}
            frameHeight={frameHeight}
            onCropChange={onCropChange}
          />
        ) : null}

        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.tint, styles.tintLeft, { width: frameLeft }]} />
          <View style={[styles.tint, styles.tintRight, { width: frameLeft }]} />
          <CropCornerTint corner="topLeft" style={[styles.cornerTop, { left: frameLeft }]} />
          <CropCornerTint corner="topRight" style={[styles.cornerTop, { left: cornerRight }]} />
          <CropCornerTint corner="bottomLeft" style={[styles.cornerBottom, { left: frameLeft }]} />
          <CropCornerTint corner="bottomRight" style={[styles.cornerBottom, { left: cornerRight }]} />
          <View style={[styles.frame, { left: frameLeft, width: frameWidth, height: frameHeight }]} />
        </View>

        {backdrop ? (
          <View style={styles.removeButton}>
            <GlassIconButton size={REMOVE_BUTTON_SIZE} onPress={onRemove} accessibilityLabel="Remove banner">
              <CrossSmallIcon />
            </GlassIconButton>
          </View>
        ) : null}
      </View>

      <Text style={styles.hint}>
        Pinch to zoom
        <Text style={styles.hintSeparator}>{'  ✦  '}</Text>
        Drag to reposition
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'center',
    borderRadius: Radius.cropEditor,
    overflow: 'hidden',
    backgroundColor: Colors.black,
  },
  image: {
    position: 'absolute',
  },
  tint: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: Colors.cropTint,
  },
  tintLeft: {
    left: 0,
  },
  tintRight: {
    right: 0,
  },
  cornerTop: {
    position: 'absolute',
    top: 0,
  },
  cornerBottom: {
    position: 'absolute',
    bottom: 0,
  },
  frame: {
    position: 'absolute',
    top: 0,
    borderWidth: CROP_FRAME_BORDER_WIDTH,
    borderColor: Colors.white,
    borderRadius: Radius.cropFrame,
  },
  removeButton: {
    position: 'absolute',
    top: REMOVE_BUTTON_INSET,
    right: REMOVE_BUTTON_INSET,
  },
  hint: {
    textAlign: 'center',
    lineHeight: HINT_LINE_HEIGHT,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.tiny,
    color: Colors.hintText,
  },
  hintSeparator: {
    fontSize: FontSize.micro,
  },
});
