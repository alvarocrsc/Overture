import type React from 'react';
import { StyleSheet } from 'react-native';
import type { TextProps } from './Themed';
import { Text } from './Themed';

export function MonoText(props: TextProps): React.JSX.Element {
  return <Text {...props} style={[props.style, styles.mono]} />;
}

const styles = StyleSheet.create({
  mono: {
    fontFamily: 'SpaceMono',
  },
});
