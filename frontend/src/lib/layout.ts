import { useWindowDimensions } from 'react-native';

export const SCREEN_PADDING_H = 20;

export const CARD_GAP = 10;

export const CAROUSEL_SNAP_PADDING = 16;

export interface LayoutValues {
  screenWidth: number;
  screenHeight: number;
  contentWidth: number;
  gridCardWidth: number;
  favoritePosterWidth: number;
  carouselCardWidth: number;
  fullCarouselCardWidth: number;
  suggestionCardWidth: number;
  recentActivityPosterWidth: number;
  isSmallScreen: boolean;
  isTinyScreen: boolean;
}

export function useLayout(): LayoutValues {
  const { width, height } = useWindowDimensions();

  const contentWidth = width - SCREEN_PADDING_H * 2;
  const gridCardWidth = (contentWidth - CARD_GAP) / 2;
  const favoritePosterWidth = (contentWidth - CARD_GAP * 3) / 4;
  const carouselCardWidth = width - SCREEN_PADDING_H * 2 - 32;
  const fullCarouselCardWidth = width - SCREEN_PADDING_H * 2;
  const suggestionCardWidth = (contentWidth - CARD_GAP) / 2;
  const recentActivityPosterWidth = (contentWidth - CARD_GAP * 3) / 4;

  return {
    screenWidth: width,
    screenHeight: height,
    contentWidth,
    gridCardWidth,
    favoritePosterWidth,
    carouselCardWidth,
    fullCarouselCardWidth,
    suggestionCardWidth,
    recentActivityPosterWidth,
    isSmallScreen: width < 320,
    isTinyScreen: width < 260,
  };
}
