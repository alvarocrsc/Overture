import { useCallback, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { KeyboardTypeOptions } from 'react-native';
import { useFocusEffect, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  Colors,
  FontFamily,
  FontSize,
  LetterSpacing,
} from '@/src/lib/colors';

interface InvisibleInputProps {
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  prefix?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  secureTextEntry?: boolean;
  autoFocus?: boolean;
  maxLength?: number;
}

export function InvisibleInput({
  value,
  onChangeText,
  placeholder,
  prefix,
  keyboardType,
  autoCapitalize = 'sentences',
  secureTextEntry = false,
  autoFocus = false,
  maxLength,
}: InvisibleInputProps): React.JSX.Element {
  const inputRef = useRef<TextInput>(null);
  const navigation = useNavigation();
  const [hidden, setHidden] = useState(secureTextEntry);

  useFocusEffect(
    useCallback(() => {
      if (!autoFocus) return;

      if (Keyboard.isVisible()) {
        inputRef.current?.focus();
        return;
      }

      const unsubscribe = navigation.getParent()?.addListener(
        'transitionEnd' as never,
        () => {
          inputRef.current?.focus();
          unsubscribe?.();
        },
      );

      return () => unsubscribe?.();
    }, [autoFocus, navigation]),
  );

  return (
    <View style={styles.row}>
      {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        secureTextEntry={hidden}
        maxLength={maxLength}
        style={[
          styles.input,
          { color: value.length > 0 ? Colors.white : Colors.textMuted },
        ]}
        cursorColor={Colors.white}
        selectionColor={Colors.accentBlue}
        returnKeyType="done"
        keyboardAppearance="dark"
      />
      {secureTextEntry && (
        <Pressable
          onPress={() => setHidden((prev) => !prev)}
          style={styles.toggle}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessible
          accessibilityRole="button"
          accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
        >
          <Ionicons
            name={hidden ? 'eye-off-outline' : 'eye-outline'}
            size={18}
            color={Colors.textMuted}
          />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: {
    position: 'absolute',
    right: 0,
  },
  prefix: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.inputLarge,
    color: Colors.textMuted,
    letterSpacing: LetterSpacing.tight,
  },
  input: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.inputLarge,
    letterSpacing: LetterSpacing.tight,
    textAlign: 'center',
  },
});
