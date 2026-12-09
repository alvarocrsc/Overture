import React, { useRef } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInput as TextInputType,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import CrossSmallIcon from '@/src/components/icons/CrossSmallIcon';
import SearchIcon from '@/src/components/icons/SearchIcon';
import { Colors, FontFamily, FontSize, LetterSpacing, Radius } from '@/src/lib/colors';

export type SearchBarVariant = 'outlined' | 'filled';

const DEFAULT_PLACEHOLDER = 'Search for movies, TV shows or people';

interface Props {
  value: string;
  onChangeText: (text: string) => void;
  onFocus?: () => void;
  onClear?: () => void;
  autoFocus?: boolean;
  inputRef?: React.RefObject<TextInputType | null>;
  placeholder?: string;
  variant?: SearchBarVariant;
}

export default function LogSearchBar({
  value,
  onChangeText,
  onFocus,
  onClear,
  autoFocus,
  inputRef,
  placeholder = DEFAULT_PLACEHOLDER,
  variant = 'outlined',
}: Props): React.JSX.Element {
  const internalRef = useRef<TextInputType>(null);
  const resolvedRef = inputRef ?? internalRef;
  const variantStyles = variant === 'filled' ? filledStyles : outlinedStyles;

  return (
    <Pressable
      style={variantStyles.touchArea}
      onPress={() => resolvedRef.current?.focus()}
      hitSlop={{ top: 10, bottom: 10, left: 0, right: 0 }}
    >
      <View style={variantStyles.container}>
        <View style={variantStyles.iconWrapper}>
          {variant === 'filled' ? (
            <SearchIcon />
          ) : (
            <Ionicons name="search" size={16} color={Colors.white} />
          )}
        </View>
        <TextInput
          ref={resolvedRef}
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          autoFocus={autoFocus}
          placeholder={placeholder}
          placeholderTextColor={variant === 'filled' ? Colors.textMuted : 'rgba(255,255,255,0.65)'}
          style={variantStyles.input}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
        />
        {value.length > 0 &&
          (variant === 'filled' ? (
            <Pressable
              onPress={onClear}
              hitSlop={10}
              style={filledStyles.clearButton}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <CrossSmallIcon color={Colors.textMuted} />
            </Pressable>
          ) : (
            <Ionicons
              name="close"
              size={18}
              color={Colors.white}
              onPress={onClear}
              suppressHighlighting
              style={outlinedStyles.clearIcon}
            />
          ))}
      </View>
    </Pressable>
  );
}

const outlinedStyles = StyleSheet.create({
  touchArea: {
    paddingVertical: 8,
  },
  container: {
    height: 45,
    borderRadius: Radius.searchBar,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  iconWrapper: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    color: Colors.white,
    fontFamily: FontFamily.light,
    fontSize: 13,
    letterSpacing: -0.5,
    padding: 0,
  },
  clearIcon: {
    marginLeft: 8,
    padding: 4,
  },
});

const filledStyles = StyleSheet.create({
  touchArea: {},
  container: {
    height: 40,
    borderRadius: Radius.searchFilled,
    backgroundColor: Colors.bannerBackground,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 12,
  },
  iconWrapper: {
    marginRight: 15,
  },
  input: {
    flex: 1,
    color: Colors.white,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.subtitle,
    letterSpacing: LetterSpacing.snug,
    padding: 0,
  },
  clearButton: {
    marginLeft: 8,
  },
});
