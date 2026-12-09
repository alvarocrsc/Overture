import { StyleSheet, Text } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import {
  Colors,
  FontFamily,
  FontSize,
  LetterSpacing,
} from '@/src/lib/colors';

interface PasswordHintProps {
  value: string;
}

type HintState = 'empty' | 'error' | 'success';

const HINT_FADE_IN_MS = 200;

function deriveHint(value: string): { message: string; state: HintState } {
  if (value.length === 0) return { message: '', state: 'empty' };
  if (value.length < 8) return { message: 'At least 8 characters', state: 'error' };
  if (!/[A-Z]/.test(value)) return { message: 'Add an uppercase letter', state: 'error' };
  if (!/[a-z]/.test(value)) return { message: 'Add a lowercase letter', state: 'error' };
  if (!/\d/.test(value)) return { message: 'Add a number', state: 'error' };
  return { message: 'Password looks good ✓', state: 'success' };
}

export function PasswordHint({ value }: PasswordHintProps): React.JSX.Element | null {
  const { message, state } = deriveHint(value);

  if (state === 'empty') return null;

  return (
    <Animated.View entering={FadeIn.duration(HINT_FADE_IN_MS)}>
      <Text
        style={[
          styles.hint,
          state === 'success' ? styles.success : styles.error,
        ]}
      >
        {message}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hint: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.caption,
    letterSpacing: LetterSpacing.tight,
    textAlign: 'center',
    marginTop: 8,
  },
  error: {
    color: Colors.errorRed,
  },
  success: {
    color: Colors.successGreen,
  },
});
