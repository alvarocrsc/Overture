// YouTube's Required Minimum Functionality requires an embedded player viewport of at least 200x200:
// https://developers.google.com/youtube/terms/required-minimum-functionality
export const YOUTUBE_PLAYER_MIN_SIZE = 200;

const VIDEO_ASPECT = 16 / 9;

export function embeddedPlayerHeight(width: number): number {
  return Math.max(YOUTUBE_PLAYER_MIN_SIZE, Math.round(width / VIDEO_ASPECT));
}

export function embeddedPlayerFits(width: number): boolean {
  return width >= YOUTUBE_PLAYER_MIN_SIZE;
}
