import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Line } from 'react-native-svg';

interface Props {
  width: number;
  height: number;
  rows: number;
  spacing: number;
  topOffset?: number;
  inset?: number;
  color?: string;
}

export default function DotGrid({
  width,
  height,
  rows,
  spacing,
  topOffset = 0,
  inset = 6,
  color = '#1f1f1f',
}: Props): React.JSX.Element {
  const lines: number[] = [];
  for (let i = 0; i < rows; i++) lines.push(topOffset + i * spacing);

  return (
    <Svg
      width={width}
      height={height}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      {lines.map((y, i) => (
        <Line
          key={i}
          x1={inset}
          y1={y}
          x2={width - inset}
          y2={y}
          stroke={color}
          strokeWidth={2.5}
          strokeDasharray="0,17"
          strokeLinecap="round"
        />
      ))}
    </Svg>
  );
}
