export interface ViewportBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ClearBand {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const SUBPIXEL_TOLERANCE = 0.5;

export function isBoxFullyClear(box: ViewportBox, band: ClearBand): boolean {
  'worklet';
  return (
    box.width > 0 &&
    box.height > 0 &&
    box.x >= band.left - SUBPIXEL_TOLERANCE &&
    box.y >= band.top - SUBPIXEL_TOLERANCE &&
    box.x + box.width <= band.right + SUBPIXEL_TOLERANCE &&
    box.y + box.height <= band.bottom + SUBPIXEL_TOLERANCE
  );
}
