// Map generation for When the Mountain Calls.
// A seeded mountain pass of nine connected regions (a 3x3 grid of rooms
// joined by corridors), with the quest target in the summit region, the
// clue shrine at the crossroads, gear hidden in the far regions, and two
// gated crossings — an ice pass and a chasm — guarding the summit.

import {
  MAP_W, MAP_H, REGION_W, REGION_H, TILE, ITEM, ENEMY,
  TRAILHEAD_REGION, SUMMIT_REGION, CLUE_REGION, regionCenter,
} from './config.js';
import { makeRng, randInt, shuffled } from './rng.js';
import { GEAR } from './quest.js';

function emptyGrid() {
  return Array.from({ length: MAP_H }, () => Array(MAP_W).fill(TILE.WALL));
}

function roomRect(region) {
  const n = region - 1;
  const col = n % 3;
  const row = Math.floor(n / 3);
  return { x0: col * REGION_W + 1, y0: row * REGION_H + 1, w: REGION_W - 2, h: REGION_H - 2 };
}

function carveRoom(grid, region) {
  const r = roomRect(region);
  for (let y = r.y0; y < r.y0 + r.h; y++) {
    for (let x = r.x0; x < r.x0 + r.w; x++) grid[y][x] = TILE.FLOOR;
  }
}

function carveH(grid, x0, x1, y) {
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
    if (grid[y] && grid[y][x] !== undefined) grid[y][x] = TILE.FLOOR;
  }
}

function carveV(grid, y0, y1, x) {
  for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
    if (grid[y] && grid[y][x] !== undefined) grid[y][x] = TILE.FLOOR;
  }
}

function randomFloorIn(rng, grid, region, avoid) {
  const r = roomRect(region);
  for (let tries = 0; tries < 200; tries++) {
    const x = randInt(rng, r.x0 + 1, r.x0 + r.w - 2);
    const y = randInt(rng, r.y0 + 1, r.y0 + r.h - 2);
    if (grid[y][x] !== TILE.FLOOR) continue;
    if (avoid && avoid.some((p) => p.x === x && p.y === y)) continue;
    return { x, y };
  }
  return { x: r.x0 + 1, y: r.y0 + 1 };
}

/**
 * Build the whole pass for `seedNumber` and `quest`.
 * Returns { grid, player, trailhead, clueShrine, questTarget, items, enemies,
 *   iceTiles, chasmTiles, collapseCorridor } — everything the game needs.
 */
export function generateMap(seedNumber, quest) {
  const rng = makeRng(seedNumber);
  const grid = emptyGrid();

  // Nine rooms, then corridors between neighbours: every region connects.
  for (let region = 1; region <= 9; region++) carveRoom(grid, region);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const a = regionCenter(row * 3 + col + 1);
      const b = regionCenter(row * 3 + col + 2);
      carveH(grid, a.x, b.x, a.y);
    }
  }
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 2; row++) {
      const a = regionCenter(row * 3 + col + 1);
      const b = regionCenter((row + 1) * 3 + col + 1);
      carveV(grid, a.y, b.y, a.x);
    }
  }

  // The two gated crossings into the summit (Region 3). Each gate sits in
  // the wall between two regions, so there is no way around it:
  // ice fills the wall column west of the summit, a chasm the wall row
  // south of it. Three tiles wide each, so the gate reads on the map.
  const summit = regionCenter(SUMMIT_REGION);
  const iceTiles = [];
  for (let y = summit.y - 1; y <= summit.y + 1; y++) {
    grid[y][summit.x - 11] = TILE.ICE;
    iceTiles.push({ x: summit.x - 11, y });
  }
  const chasmTiles = [];
  for (let x = summit.x - 1; x <= summit.x + 1; x++) {
    grid[summit.y + 4][x] = TILE.CHASM;
    chasmTiles.push({ x, y: summit.y + 4 });
  }

  // Scatter peaks, pines and one stream inside the rooms.
  for (let region = 1; region <= 9; region++) {
    const r = roomRect(region);
    const peaks = randInt(rng, 2, 4);
    for (let i = 0; i < peaks; i++) {
      const x = randInt(rng, r.x0, r.x0 + r.w - 1);
      const y = randInt(rng, r.y0, r.y0 + r.h - 1);
      if (grid[y][x] === TILE.FLOOR) grid[y][x] = TILE.PEAK;
    }
    const pines = randInt(rng, 1, 3);
    for (let i = 0; i < pines; i++) {
      const x = randInt(rng, r.x0, r.x0 + r.w - 1);
      const y = randInt(rng, r.y0, r.y0 + r.h - 1);
      if (grid[y][x] === TILE.FLOOR) grid[y][x] = TILE.PINE;
    }
  }
  const streamRoom = 8;
  {
    const r = roomRect(streamRoom);
    const y = r.y0 + Math.floor(r.h / 2);
    for (let x = r.x0; x < r.x0 + r.w; x++) {
      if (grid[y][x] === TILE.FLOOR) grid[y][x] = TILE.STREAM;
    }
  }

  // Trailhead, clue shrine and quest target.
  const trailhead = regionCenter(TRAILHEAD_REGION);
  trailhead.x -= 4;
  grid[trailhead.y][trailhead.x] = TILE.TRAILHEAD;
  const player = { x: trailhead.x, y: trailhead.y };

  const clueShrine = regionCenter(CLUE_REGION);
  grid[clueShrine.y][clueShrine.x] = TILE.CLUE_SHRINE;

  const questTarget = { x: summit.x + 5, y: summit.y - 1 };
  if (quest.kind === 'relic') grid[questTarget.y][questTarget.x] = TILE.RELIC;
  if (quest.kind === 'curse') grid[questTarget.y][questTarget.x] = TILE.CURSE_SHRINE;

  // Gear, hidden where the clue says to look.
  const items = [];
  const placed = [player, trailhead, clueShrine, questTarget];
  for (const key of Object.keys(GEAR)) {
    const gear = GEAR[key];
    const at = randomFloorIn(rng, grid, gear.region, placed);
    placed.push(at);
    items.push({ kind: key, glyph: gear.glyph, name: gear.name, x: at.x, y: at.y });
  }
  // Consumables scattered through the pass.
  const potionRegions = shuffled(rng, [1, 2, 4, 5, 6, 8, 9]);
  for (const region of potionRegions.slice(0, 4)) {
    const at = randomFloorIn(rng, grid, region, placed);
    placed.push(at);
    items.push({ kind: 'potion', glyph: ITEM.POTION, name: 'Mountain Tea (heals 10)', x: at.x, y: at.y });
  }
  for (const region of shuffled(rng, [2, 6, 9]).slice(0, 2)) {
    const at = randomFloorIn(rng, grid, region, placed);
    placed.push(at);
    items.push({ kind: 'flare', glyph: ITEM.FLARE, name: 'Flare (scares wolves)', x: at.x, y: at.y });
  }

  // Foes: goats low, wolves high, bandits in the middle; none at the trailhead.
  const enemies = [];
  const foePlan = [
    { region: 1, glyph: ENEMY.WOLF, n: 2 },
    { region: 2, glyph: ENEMY.WOLF, n: 2 },
    { region: 4, glyph: ENEMY.BANDIT, n: 2 },
    { region: 5, glyph: ENEMY.GOAT, n: 2 },
    { region: 6, glyph: ENEMY.BANDIT, n: 1 },
    { region: 6, glyph: ENEMY.WOLF, n: 1 },
    { region: 8, glyph: ENEMY.GOAT, n: 2 },
    { region: 9, glyph: ENEMY.GOAT, n: 1 },
    { region: 9, glyph: ENEMY.BANDIT, n: 1 },
  ];
  for (const plan of foePlan) {
    for (let i = 0; i < plan.n; i++) {
      const at = randomFloorIn(rng, grid, plan.region, placed);
      placed.push(at);
      enemies.push(makeEnemy(plan.glyph, at.x, at.y));
    }
  }
  // The Beast itself, for the beast quest, waits in the summit.
  if (quest.kind === 'beast') {
    const at = { x: questTarget.x, y: questTarget.y };
    enemies.push(makeEnemy(ENEMY.BEAST, at.x, at.y));
  }

  return {
    grid, player, trailhead, clueShrine, questTarget,
    items, enemies, iceTiles, chasmTiles,
    // The corridor the rockfall seals on the way back: the ice pass west of the summit.
    collapseTiles: iceTiles.slice(),
  };
}

/** One foe with its stats. */
export function makeEnemy(glyph, x, y) {
  const stats = {
    [ENEMY.GOAT]: { name: 'Mountain Goat', hp: 4, dmg: 1 },
    [ENEMY.WOLF]: { name: 'Grey Wolf', hp: 5, dmg: 2 },
    [ENEMY.BANDIT]: { name: 'Pass Bandit', hp: 6, dmg: 2 },
    [ENEMY.BEAST]: { name: 'Beast of the Summit', hp: 14, dmg: 4 },
  }[glyph];
  return { glyph, name: stats.name, hp: stats.hp, maxHp: stats.hp, dmg: stats.dmg, x, y, flee: 0 };
}
