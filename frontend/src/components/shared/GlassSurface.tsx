import React from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';

const GLASS_BLUR_INTENSITY = 85;
const GLASS_TINT = 'rgba(0,0,0,0.40)';
const GLASS_BORDER = 'rgba(255,255,255,0.12)';
const GLASS_BORDER_WIDTH = 0.5;

interface GlassSurfaceProps {
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  children?: React.ReactNode;
}

export default function GlassSurface({ style, onLayout, children }: GlassSurfaceProps): React.JSX.Element {
  return (
    <View style={[styles.surface, style]} onLayout={onLayout}>
      <BlurView style={StyleSheet.absoluteFill} intensity={GLASS_BLUR_INTENSITY} tint="dark" />
      <View style={[StyleSheet.absoluteFill, styles.tint]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: {
    overflow: 'hidden',
    borderWidth: GLASS_BORDER_WIDTH,
    borderColor: GLASS_BORDER,
  },
  tint: {
    backgroundColor: GLASS_TINT,
  },
});
