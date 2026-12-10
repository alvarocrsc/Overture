import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { HEADER_BUTTON_SIZE, SAVE_PILL_WIDTH } from '@/src/components/banner/banner-layout';
import { Colors, FontFamily, FontSize, LetterSpacing, Radius } from '@/src/lib/colors';

const PRESSED_OPACITY = 0.7;
const REVEAL_MS = 180;
const HIDDEN_SCALE = 0.9;

interface BannerSavePillProps {
  visible: boolean;
  saving: boolean;
  onPress: () => void;
}

export default function BannerSavePill({ visible, saving, onPress }: BannerSavePillProps): React.JSX.Element {
  const reveal = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    reveal.value = withTiming(visible ? 1 : 0, { duration: REVEAL_MS });
  }, [reveal, visible]);

  const revealStyle = useAnimatedStyle(() => ({
    opacity: reveal.value,
    transform: [{ scale: interpolate(reveal.value, [0, 1], [HIDDEN_SCALE, 1]) }],
  }));

  return (
    <Animated.View
      style={revealStyle}
      pointerEvents={visible ? 'auto' : 'none'}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    >
      <Pressable
        onPress={onPress}
        disabled={saving}
        accessibilityRole="button"
        accessibilityLabel="Save banner"
        accessibilityState={{ busy: saving, disabled: saving }}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
      >
        {saving ? (
          <ActivityIndicator color={Colors.black} size="small" />
        ) : (
          <Text style={styles.label}>Save</Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: SAVE_PILL_WIDTH,
    height: HEADER_BUTTON_SIZE,
    borderRadius: Radius.pill,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: PRESSED_OPACITY,
  },
  label: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.small,
    color: Colors.black,
    letterSpacing: LetterSpacing.snug,
    includeFontPadding: false,
  },
});
