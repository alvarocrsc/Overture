import React, { useState } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';

import PosterViewer from '@/src/components/shared/PosterViewer';
import { useImageShare } from '@/src/hooks/use-image-share';
import { LONG_PRESS_DELAY, Radius } from '@/src/lib/colors';
import { originalImageUrl } from '@/src/lib/tmdb';

interface ZoomablePosterProps {
  posterPath: string | null;
  style: StyleProp<ViewStyle>;
}

export default function ZoomablePoster({
  posterPath,
  style,
}: ZoomablePosterProps): React.JSX.Element | null {
  const [isOpen, setIsOpen] = useState(false);
  const share = useImageShare();

  if (posterPath == null) return null;
  const uri = originalImageUrl(posterPath);
  if (!uri) return null;

  return (
    <>
      <Pressable
        style={({ pressed }) => [style, pressed && styles.pressed]}
        onPress={() => setIsOpen(true)}
        onLongPress={() => share(posterPath)}
        delayLongPress={LONG_PRESS_DELAY}
        accessibilityRole="imagebutton"
        accessibilityLabel="View poster. Long press to share or save."
      >
        <Image source={{ uri }} style={styles.image} contentFit="cover" />
      </Pressable>

      {isOpen ? (
        <PosterViewer
          posterPath={posterPath}
          onClose={() => setIsOpen(false)}
          onLongPress={share}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  image: {
    width: '100%',
    height: '100%',
    borderRadius: Radius.poster,
  },
  pressed: {
    opacity: 0.85,
  },
});
