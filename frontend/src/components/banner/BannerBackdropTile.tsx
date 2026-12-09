import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';

import { Colors, Radius } from '@/src/lib/colors';
import { backdropUrlFromPath } from '@/src/lib/tmdb';
import type { BannerBackdrop } from '@/src/types/profile.types';

const PRESSED_OPACITY = 0.7;
const TILE_FADE_MS = 120;
const SELECTED_BORDER_WIDTH = 2;

interface BannerBackdropTileProps {
  backdrop: BannerBackdrop;
  index: number;
  width: number;
  height: number;
  isSelected: boolean;
  onPress: (backdrop: BannerBackdrop) => void;
}

function BannerBackdropTile({
  backdrop,
  index,
  width,
  height,
  isSelected,
  onPress,
}: BannerBackdropTileProps): React.JSX.Element {
  return (
    <Pressable
      onPress={() => onPress(backdrop)}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`Backdrop ${index + 1}`}
      style={({ pressed }) => [styles.tile, { width, height }, pressed && styles.pressed]}
    >
      <Image
        source={{ uri: backdropUrlFromPath(backdrop.file_path, 'w780') }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={TILE_FADE_MS}
      />
      {isSelected ? <View pointerEvents="none" style={styles.selectedBorder} /> : null}
    </Pressable>
  );
}

export default React.memo(BannerBackdropTile);

const styles = StyleSheet.create({
  tile: {
    borderRadius: Radius.bannerTile,
    overflow: 'hidden',
    backgroundColor: Colors.skeleton,
  },
  pressed: {
    opacity: PRESSED_OPACITY,
  },
  selectedBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: Radius.bannerTile,
    borderWidth: SELECTED_BORDER_WIDTH,
    borderColor: Colors.accentBlue,
  },
});
