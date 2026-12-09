import { useMemo } from 'react';

import { useLayout } from '@/src/lib/layout';
import { BANNER_ASPECT } from '@/src/utils/banner-crop.utils';

const FIGMA_SCREEN_WIDTH = 390;

export const HEADER_TOP_OFFSET = 15;
export const HEADER_BUTTON_SIZE = 35;
export const HEADER_LEFT_INSET = 20;
export const HEADER_RIGHT_INSET = 15;
export const HEADER_TITLE_CENTER = 11;
export const HEADER_SUBTITLE_CENTER = 28;
export const SAVE_PILL_WIDTH = 61;

export const EDITOR_TOP_GAP = 24;
export const REMOVE_BUTTON_SIZE = 27;
export const REMOVE_BUTTON_INSET = 10;
export const CROP_FRAME_BORDER_WIDTH = 1.2;
export const HINT_LINE_HEIGHT = 32;

export const SEARCH_TOP_GAP = 3;
export const PINNED_BOTTOM_GAP = 7;

export const GRID_GAP = 7;
export const TILE_LOGO_INSET = 10;
export const PICKER_HEADER_GAP = 10;

const EDITOR_FIGMA_WIDTH = 360;
const EDITOR_FIGMA_HEIGHT = 190;
const SEARCH_FIGMA_SIDE_MARGIN = 25;
const TILE_FIGMA_WIDTH = 184.5;
const TILE_FIGMA_HEIGHT = 92;

export interface BannerLayout {
  editorWidth: number;
  editorHeight: number;
  frameWidth: number;
  frameHeight: number;
  frameLeft: number;
  searchSideMargin: number;
  tileWidth: number;
  tileHeight: number;
  tileScale: number;
}

export function useBannerLayout(): BannerLayout {
  const { screenWidth } = useLayout();

  return useMemo(() => {
    const scale = screenWidth / FIGMA_SCREEN_WIDTH;
    const editorWidth = EDITOR_FIGMA_WIDTH * scale;
    const editorHeight = EDITOR_FIGMA_HEIGHT * scale;
    const frameWidth = editorHeight * BANNER_ASPECT;
    const tileWidth = (screenWidth - GRID_GAP * 3) / 2;
    return {
      editorWidth,
      editorHeight,
      frameWidth,
      frameHeight: editorHeight,
      frameLeft: (editorWidth - frameWidth) / 2,
      searchSideMargin: SEARCH_FIGMA_SIDE_MARGIN * scale,
      tileWidth,
      tileHeight: (tileWidth * TILE_FIGMA_HEIGHT) / TILE_FIGMA_WIDTH,
      tileScale: tileWidth / TILE_FIGMA_WIDTH,
    };
  }, [screenWidth]);
}
