import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';
import {
  Colors,
  Dimensions,
  FontFamily,
  FontSize,
  LetterSpacing,
  Radius,
} from '@/src/lib/colors';

interface PrimaryButtonProps {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'light' | 'dark';
  width?: number;
  height?: number;
}

export function PrimaryButton({
  label,
  onPress,
  loading = false,
  disabled = false,
  variant = 'light',
  width,
  height,
}: PrimaryButtonProps): React.JSX.Element {
  const isLight = variant === 'light';

  return (
    <Pressable
      onPress={disabled || loading ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        isLight ? styles.light : styles.dark,
        { width: width ?? Dimensions.buttonWidth, height: height ?? Dimensions.buttonHeight },
        (disabled || loading) && styles.disabled,
        pressed && !(disabled || loading) && styles.pressed,
      ]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator color={isLight ? Colors.buttonText : Colors.white} />
      ) : (
        <Text style={[styles.label, isLight ? styles.labelLight : styles.labelDark]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: Radius.button,
    justifyContent: 'center',
    alignItems: 'center',
  },
  light: {
    backgroundColor: Colors.white,
  },
  dark: {
    backgroundColor: Colors.background,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.7,
  },
  label: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body,
    letterSpacing: LetterSpacing.tight,
  },
  labelLight: {
    color: Colors.buttonText,
  },
  labelDark: {
    color: Colors.white,
  },
});
