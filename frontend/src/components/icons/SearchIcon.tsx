import React from 'react';
import Svg, { Path } from 'react-native-svg';

import { Colors } from '@/src/lib/colors';

interface Props {
  size?: number;
  color?: string;
}

export default function SearchIcon({ size = 17, color = Colors.textMuted }: Props): React.JSX.Element {
  return (
    <Svg width={size} height={size} viewBox="0 0 17 17" fill="none">
      <Path
        d="M12.8267 12.8103L16 16M12.8267 12.8103C14.0747 11.5582 14.8462 9.83062 14.8462 7.92308C14.8462 4.09958 11.7467 1 7.92308 1C4.09946 1 1 4.09958 1 7.92308C1 11.7467 4.09946 14.8462 7.92308 14.8462C9.83892 14.8462 11.5732 14.068 12.8267 12.8103Z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}
