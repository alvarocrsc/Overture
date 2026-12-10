import React from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Colors } from '@/src/lib/colors';

export type CropCorner = 'topLeft' | 'topRight' | 'bottomRight' | 'bottomLeft';

export const CROP_CORNER_TINT_SIZE = 5;

interface Props {
  corner: CropCorner;
  style?: StyleProp<ViewStyle>;
}

export default function CropCornerTint({ corner, style }: Props): React.JSX.Element {
  return (
    <Svg
      width={CROP_CORNER_TINT_SIZE}
      height={CROP_CORNER_TINT_SIZE}
      viewBox="0 0 5 5"
      fill="none"
      style={[styles[corner], style]}
    >
      <Path
        d="M0 0.0451351C0 -0.505405 1.88418 4.14584 5 5H0C0 5 0 0.595676 0 0.0451351Z"
        fill={Colors.cropTint}
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  bottomLeft: {},
  topLeft: { transform: [{ rotate: '90deg' }] },
  topRight: { transform: [{ rotate: '90deg' }, { scaleY: -1 }] },
  bottomRight: { transform: [{ rotate: '-90deg' }] },
});
