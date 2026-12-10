export interface LogoDimensions {
  width: number;
  height: number;
}

const LOGO_AREA = 2100;

const LOGO_MAX_WIDTH = 124;

const LOGO_MAX_HEIGHT = 40;

export function equalAreaLogoSize(aspectRatio: number, scale: number): LogoDimensions {
  const width = Math.sqrt(LOGO_AREA * aspectRatio) * scale;
  const height = width / aspectRatio;
  const fit = Math.min(1, (LOGO_MAX_WIDTH * scale) / width, (LOGO_MAX_HEIGHT * scale) / height);
  return { width: width * fit, height: height * fit };
}
