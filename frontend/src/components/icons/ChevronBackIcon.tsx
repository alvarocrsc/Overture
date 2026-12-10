import React from 'react';
import Svg, { Path } from 'react-native-svg';

import { Colors } from '@/src/lib/colors';

interface Props {
  size?: number;
  color?: string;
}

export default function ChevronBackIcon({ size = 35, color = Colors.white }: Props): React.JSX.Element {
  return (
    <Svg width={size} height={size} viewBox="0 0 35 35" fill="none">
      <Path
        d="M19 13L14.8485 17.1515C14.3799 17.6201 14.3799 18.3799 14.8485 18.8485L19 23"
        stroke={color}
        strokeLinecap="round"
      />
    </Svg>
  );
}
