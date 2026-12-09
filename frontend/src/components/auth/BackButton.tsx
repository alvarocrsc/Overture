import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { Colors, FontFamily, LetterSpacing } from '@/src/lib/colors';

interface BackButtonProps {
  onPress?: () => void;
}

export function BackButton({ onPress }: BackButtonProps): React.JSX.Element {
  const handlePress = (): void => {
    if (onPress) {
      onPress();
    } else {
      router.back();
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      accessible
      accessibilityRole="button"
      accessibilityLabel="Go back"
    >
      <Text style={styles.chevron}>‹</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  chevron: {
    fontFamily: FontFamily.regular,
    fontSize: 28,
    color: Colors.white,
    lineHeight: 30,
    letterSpacing: LetterSpacing.tight,
    includeFontPadding: false,
  },
});
