// Shared constants for When the Mountain Calls: map size, region layout,
// tile glyphs and the tuning numbers the other modules agree on.

export const MAP_W = 66;
export const MAP_H = 27;

// Nine regions in a 3x3 grid, numbered row-major, 1..9:
//   1 2 3
//   4 5 6
//   7 8 9
// The trailhead (start) is Region 7; the summit, where the quest waits,
// is Region 3.
export const REGION_COLS = 3;
export const REGION_ROWS = 3;
export const REGION_W = 22;
export const REGION_H = 9;
export const TRAILHEAD_REGION = 7;
export const SUMMIT_REGION = 3;
export const CLUE_REGION = 5;

export const TILE = {
  WALL: '#',
  FLOOR: '.',
  PEAK: '^',
  PINE: 'Y',
  STREAM: '~',
  ICE: 'I',
  CHASM: '=',
  TRAILHEAD: 'H',
  CLUE_SHRINE: '?',
  CURSE_SHRINE: '&',
  RELIC: '$',
};

export const ITEM = {
  CRAMPONS: 'C',
  ROPE: 'R',
  AXE: 'A',
  TORCH: 't',
  FLARE: 'F',
  POTION: '!',
};

export const ENEMY = {
  GOAT: 'g',
  WOLF: 'w',
  BANDIT: 'b',
  BEAST: 'B',
};

export const PLAYER_GLYPH = '@';

// Region of a map position, 1..9 (row-major).
export function regionOf(x, y) {
  const col = Math.max(0, Math.min(REGION_COLS - 1, Math.floor(x / REGION_W)));
  const row = Math.max(0, Math.min(REGION_ROWS - 1, Math.floor(y / REGION_H)));
  return row * REGION_COLS + col + 1;
}

// Centre of a region's room (the room sits inset by one tile).
export function regionCenter(region) {
  const n = region - 1;
  const col = n % REGION_COLS;
  const row = Math.floor(n / REGION_COLS);
  return {
    x: col * REGION_W + Math.floor(REGION_W / 2),
    y: row * REGION_H + Math.floor(REGION_H / 2),
  };
}

// Compass name of a region, for the clue and the panel.
export const REGION_NAMES = {
  1: 'North-West Heights',
  2: 'North Ridge',
  3: 'North-East Summit',
  4: 'West Slopes',
  5: 'The Old Crossroads',
  6: 'East Slopes',
  7: 'Trailhead Valley',
  8: 'South Ridge',
  9: 'South-East Crags',
};
