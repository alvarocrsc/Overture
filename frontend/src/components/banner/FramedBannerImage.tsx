import React from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

import { Colors } from '@/src/lib/colors';
import { backdropUrlFromPath } from '@/src/lib/tmdb';
import { pickTmdbSize } from '@/src/utils/banner-crop.utils';
import type { ProfileBanner } from '@/src/types/profile.types';

const IMAGE_FADE_MS = 150;

interface FramedBannerImageProps {
  banner: ProfileBanner | null;
  legacyBackdropPath: string | null;
  width: number;
  height: number;
}

interface FramedImageProps {
  banner: ProfileBanner;
  width: number;
  height: number;
}

function FramedImage({ banner, width, height }: FramedImageProps): React.JSX.Element {
  const { crop } = banner;
  const imageWidth = width / crop.w;
  const imageHeight = height / crop.h;
  const size = pickTmdbSize(width, crop, PixelRatio.get());

  return (
    <Image
      source={{ uri: backdropUrlFromPath(banner.file_path, size) }}
      placeholder={{ uri: backdropUrlFromPath(banner.file_path, 'w780') }}
      placeholderContentFit="fill"
      style={[
        styles.framedImage,
        { left: -crop.x * imageWidth, top: -crop.y * imageHeight, width: imageWidth, height: imageHeight },
      ]}
      contentFit="fill"
      transition={IMAGE_FADE_MS}
    />
  );
}

export default function FramedBannerImage({
  banner,
  legacyBackdropPath,
  width,
  height,
}: FramedBannerImageProps): React.JSX.Element {
  return (
    <View style={[styles.frame, { width, height }]}>
      {banner !== null ? (
        <FramedImage banner={banner} width={width} height={height} />
      ) : legacyBackdropPath !== null ? (
        <Image
          source={{ uri: backdropUrlFromPath(legacyBackdropPath, 'w1280') }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={IMAGE_FADE_MS}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: Colors.imageFallback,
  },
  framedImage: {
    position: 'absolute',
  },
});
