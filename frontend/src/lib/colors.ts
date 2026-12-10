export const Colors = {
  background: '#121212',
  accentBlue: '#1a77da',
  white: '#FFFFFF',
  textMuted: '#a5a5a5',
  skipBackground: '#2e2e2e',
  progressTrack: '#525252',
  progressFill: '#FFFFFF',
  errorRed: '#FF4D4F',
  successGreen: '#52C41A',
  buttonText: '#121212',
  inputBorder: '#FFFFFF',
  searchBackground: 'transparent',
  dividesGood: '#1d9e75',
  dividesBad: '#e24b4a',
  cardBackground: '#171717',
  starGold: '#F5B800',
  bannerBackground: '#292929',
  importTrack: '#d9d9d9',
  rulerTick: '#8c8c8c',
  black: '#000000',
  cropTint: 'rgba(0,0,0,0.61)',
  hintText: '#777777',
  skeleton: '#1a1a1a',
  imageFallback: '#1f1f1f',
  titleShadow: 'rgba(0,0,0,0.7)',
} as const;

export const FontFamily = {
  black: 'Geist_900Black',
  extraBold: 'Geist_800ExtraBold',
  bold: 'Geist_700Bold',
  semiBold: 'Geist_600SemiBold',
  medium: 'Geist_500Medium',
  regular: 'Geist_400Regular',
  light: 'Geist_300Light',
} as const;

export const FontSize = {
  heading: 32,
  inputLarge: 24,
  body: 15,
  subtitle: 14,
  caption: 12,
  small: 13,
  tiny: 11,
  micro: 10,
  screenTitle: 23,
} as const;

export const LetterSpacing = {
  tight: -1,
  snug: -0.5,
} as const;

export const Spacing = {
  screenH: 20,
  buttonH: 33,
} as const;

export const Radius = {
  sheet: 20,
  button: 12,
  skip: 8,
  progress: 100,
  poster: 6,
  searchBar: 50,
  avatar: 100,
  pill: 100,
  bannerTile: 7,
  cropEditor: 10,
  cropFrame: 5,
  searchFilled: 12,
} as const;

export const TAB_BAR_HEIGHT = 55;

export const TAB_BAR_BOTTOM_OFFSET = 0;

export const FLOATING_BACK_BUTTON_SIZE = 32;

export const FLOATING_BACK_BUTTON_OFFSET = 6;

export const LONG_PRESS_DELAY = 250;

export const TRAILER_BACKDROP_FADE_MS = 150;

export const Dimensions = {
  progressBarWidth: 100,
  progressBarHeight: 8,
  buttonWidth: 323,
  buttonHeight: 43,
  uploadButtonWidth: 204,
  uploadButtonHeight: 38,
  skipButtonWidth: 80,
  skipButtonHeight: 30,
  avatarSize: 133,
  dragHandleWidth: 70,
  dragHandleHeight: 3,
  inputHeight: 43,
  searchBarHeight: 45,
  posterGridColumns: 4,
  posterWidth: 80,
  posterAspect: 1.5,
} as const;
