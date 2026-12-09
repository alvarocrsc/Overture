import React from 'react';
import { StyleSheet, View } from 'react-native';
import { FullStarIcon } from '@/src/components/icons/FullStarIcon';
import { HalfStarIcon } from '@/src/components/icons/HalfStarIcon';
import { Colors } from '@/src/lib/colors';

interface StarRatingProps {
  rating: number;
  size?: number;
  color?: string;
  gap?: number;
}

export default function StarRating({
  rating,
  size = 14,
  color = Colors.accentBlue,
  gap = 0.9,
}: StarRatingProps): React.JSX.Element {
  const fullStars = Math.floor(rating);
  const hasHalf = rating % 1 >= 0.5;

  return (
    <View style={[styles.row, { gap }]}>
      {Array.from({ length: fullStars }).map((_, i) => (
        <FullStarIcon key={`full-${i}`} size={size} color={color} />
      ))}
      {hasHalf && <HalfStarIcon size={size} color={color} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
