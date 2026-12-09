import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import GlassSurface from '@/src/components/shared/GlassSurface';

const PRESSED_OPACITY = 0.7;

interface GlassIconButtonProps {
  size: number;
  onPress: () => void;
  accessibilityLabel: string;
  children: React.ReactNode;
}

export default function GlassIconButton({
  size,
  onPress,
  accessibilityLabel,
  children,
}: GlassIconButtonProps): React.JSX.Element {
  const [pressed, setPressed] = useState(false);
  const circle = { width: size, height: size, borderRadius: size / 2 };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[circle, pressed && styles.pressed]}
    >
      <GlassSurface style={[circle, styles.content]}>{children}</GlassSurface>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: PRESSED_OPACITY,
  },
});
