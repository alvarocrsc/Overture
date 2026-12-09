import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { FullStarIcon } from '@/src/components/icons/FullStarIcon';
import { HalfStarIcon } from '@/src/components/icons/HalfStarIcon';
import { Colors } from '@/src/lib/colors';

interface InteractiveStarRatingProps {
  value: number;
  onChange: (value: number) => void;
  size?: number;
  color?: string;
  emptyColor?: string;
  gap?: number;
}

export default function InteractiveStarRating({
  value,
  onChange,
  size = 22,
  color = Colors.accentBlue,
  emptyColor = 'rgba(255,255,255,0.25)',
  gap = 4,
}: InteractiveStarRatingProps): React.JSX.Element {
  const [pressed, setPressed] = useState<number | null>(null);
  const display = pressed ?? value;

  const handlePress = (half: number): void => {
    const next = half === value ? 0 : half;
    onChange(next);
  };

  return (
    <View style={[styles.row, { gap }]}>
      {[0, 1, 2, 3, 4].map((i) => {
        const starValue = i + 1;
        const fill =
          display >= starValue
            ? 'full'
            : display >= starValue - 0.5
              ? 'half'
              : 'empty';
        return (
          <View key={i} style={{ width: size, height: size }}>
            {fill === 'full' ? (
              <FullStarIcon size={size} color={color} />
            ) : fill === 'half' ? (
              <View style={StyleSheet.absoluteFill}>
                <FullStarIcon size={size} color={emptyColor} />
                <View style={StyleSheet.absoluteFill}>
                  <HalfStarIcon size={size} color={color} />
                </View>
              </View>
            ) : (
              <FullStarIcon size={size} color={emptyColor} />
            )}

            <View style={styles.targets} pointerEvents="box-none">
              <Pressable
                onPressIn={() => setPressed(starValue - 0.5)}
                onPressOut={() => setPressed(null)}
                onPress={() => handlePress(starValue - 0.5)}
                style={styles.halfTarget}
                hitSlop={2}
              />
              <Pressable
                onPressIn={() => setPressed(starValue)}
                onPressOut={() => setPressed(null)}
                onPress={() => handlePress(starValue)}
                style={styles.halfTarget}
                hitSlop={2}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  targets: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
  },
  halfTarget: {
    flex: 1,
    height: '100%',
  },
});
