import React from 'react';
import { PixelRatio, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';

import { TILE_LOGO_INSET } from '@/src/components/banner/banner-layout';
import { Colors, FontFamily, FontSize, LetterSpacing, Radius } from '@/src/lib/colors';
import { backdropUrlFromPath, logoSizeForWidth, logoUrlFromPath } from '@/src/lib/tmdb';
import { equalAreaLogoSize } from '@/src/utils/banner-logo.utils';
import type { BackdropOption } from '@/src/types/profile.types';

const PRESSED_OPACITY = 0.7;
const TILE_FADE_MS = 120;
const FALLBACK_TITLE_LINES = 2;

interface BannerTitleTileProps {
  option: BackdropOption;
  backdropPath: string;
  width: number;
  height: number;
  scale: number;
  onPress: (option: BackdropOption) => void;
}

interface TileLogoProps {
  option: BackdropOption;
  scale: number;
}

function TileLogo({ option, scale }: TileLogoProps): React.JSX.Element {
  if (option.logo_path === null || option.logo_aspect_ratio === null) {
    return (
      <Text style={styles.fallbackTitle} numberOfLines={FALLBACK_TITLE_LINES}>
        {option.title}
      </Text>
    );
  }

  const size = equalAreaLogoSize(option.logo_aspect_ratio, scale);
  const uri = logoUrlFromPath(option.logo_path, logoSizeForWidth(size.width * PixelRatio.get()));

  return (
    <Image
      source={{ uri }}
      style={size}
      contentFit="contain"
      contentPosition="left bottom"
      transition={TILE_FADE_MS}
      accessible={false}
    />
  );
}

function BannerTitleTile({
  option,
  backdropPath,
  width,
  height,
  scale,
  onPress,
}: BannerTitleTileProps): React.JSX.Element {
  return (
    <Pressable
      onPress={() => onPress(option)}
      accessibilityRole="button"
      accessibilityLabel={`Choose a backdrop from ${option.title}`}
      style={({ pressed }) => [styles.tile, { width, height }, pressed && styles.pressed]}
    >
      <Image
        source={{ uri: backdropUrlFromPath(backdropPath, 'w780') }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={TILE_FADE_MS}
      />
      <View style={[styles.logoSlot, { maxWidth: width - TILE_LOGO_INSET * 2 }]}>
        <TileLogo option={option} scale={scale} />
      </View>
    </Pressable>
  );
}

export default React.memo(BannerTitleTile);

const styles = StyleSheet.create({
  tile: {
    borderRadius: Radius.bannerTile,
    overflow: 'hidden',
    backgroundColor: Colors.skeleton,
  },
  pressed: {
    opacity: PRESSED_OPACITY,
  },
  logoSlot: {
    position: 'absolute',
    left: TILE_LOGO_INSET,
    bottom: TILE_LOGO_INSET,
  },
  fallbackTitle: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.body,
    color: Colors.white,
    letterSpacing: LetterSpacing.snug,
    includeFontPadding: false,
    textShadowColor: Colors.titleShadow,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
