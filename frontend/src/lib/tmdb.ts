const IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';

export type PosterSize = 'w185' | 'w342' | 'w500' | 'original';
export type BackdropSize = 'w300' | 'w780' | 'w1280' | 'original';
export type LogoSize = 'w45' | 'w92' | 'w154' | 'w185' | 'w300' | 'w500' | 'original';
export type StillSize = 'w92' | 'w185' | 'w300' | 'original';

export function posterUrlFromPath(path: string, size: PosterSize = 'original'): string {
  return `${IMAGE_BASE_URL}/${size}${path}`;
}

export function posterUrl(path: string | null | undefined, size: PosterSize = 'original'): string | null {
  if (!path) return null;
  return posterUrlFromPath(path, size);
}

export function backdropUrl(path: string | null | undefined, size: BackdropSize = 'w780'): string | null {
  if (!path) return null;
  return `${IMAGE_BASE_URL}/${size}${path}`;
}

export function stillUrl(
  path: string | null | undefined,
  size: StillSize = 'w300',
): string | null {
  if (!path) return null;
  return `${IMAGE_BASE_URL}/${size}${path}`;
}

export function originalImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return `${IMAGE_BASE_URL}/original${path}`;
}

export function logoUrl(path: string | null | undefined, size: LogoSize = 'w185'): string | null {
  if (!path) return null;
  return `${IMAGE_BASE_URL}/${size}${path}`;
}
