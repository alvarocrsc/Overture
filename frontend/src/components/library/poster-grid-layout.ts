import { useWindowDimensions } from 'react-native';

export const SCREEN_PADDING = 20;
export const GAP = 10;
export const COLUMNS = 3;
export const POSTER_ASPECT = 165 / 110;
export const RATING_BLOCK_HEIGHT = 20;

export interface PosterCellSize {
  width: number;
  posterHeight: number;
  cellHeight: number;
}

export function usePosterCellSize(): PosterCellSize {
  const { width } = useWindowDimensions();
  const cellWidth = Math.floor(
    (width - SCREEN_PADDING * 2 - GAP * (COLUMNS - 1)) / COLUMNS,
  );
  const posterHeight = Math.round(cellWidth * POSTER_ASPECT);
  return {
    width: cellWidth,
    posterHeight,
    cellHeight: posterHeight + RATING_BLOCK_HEIGHT,
  };
}
