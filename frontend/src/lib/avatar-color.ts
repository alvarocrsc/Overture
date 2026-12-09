function toInt32(value: number): number {
  return value | 0;
}

function hashUsername(username: string): number {
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = toInt32(username.charCodeAt(i) + ((hash << 5) - hash));
  }
  return Math.abs(hash);
}

const AVATAR_PALETTE = [
  { body: '#1A77DA', background: '#BAD6F4' },
  { body: '#E24B4A', background: '#F6C9C9' },
  { body: '#FF8C42', background: '#FFDCC6' },
  { body: '#F5A623', background: '#FCE4BD' },
  { body: '#1D9E75', background: '#BBE2D6' },
  { body: '#00BCD4', background: '#B3EBF2' },
  { body: '#7F77DD', background: '#D9D6F5' },
  { body: '#FF6B9D', background: '#FFD3E2' },
  { body: '#E67E22', background: '#F8D8BD' },
  { body: '#9B59B6', background: '#E1CDE9' },
] as const;

function paletteFor(username: string): (typeof AVATAR_PALETTE)[number] {
  return AVATAR_PALETTE[hashUsername(username) % AVATAR_PALETTE.length];
}

export function getAvatarColor(username: string): string {
  return paletteFor(username).body;
}

export function getAvatarBgColor(username: string): string {
  return paletteFor(username).background;
}
