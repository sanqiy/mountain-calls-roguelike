// The game itself: state, turns, combat, gear, the quest, and the pass
// changing behind the player. No DOM in here — render.js draws a Game,
// input.js feeds it keys, shots.js drives it with an autopilot.

import {
  MAP_W, MAP_H, TILE, ITEM, ENEMY, PLAYER_GLYPH,
  TRAILHEAD_REGION, SUMMIT_REGION, regionOf,
} from './config.js';
import { generateMap, makeEnemy } from './map.js';
import { questForSeed, trueClue, GEAR } from './quest.js';
import { makeRng, randInt } from './rng.js';

export const PLAYER_MAX_HP = 24;
const BASE_DMG = 4;
const POTION_HEAL = 10;
const FLARE_RANGE = 5;
const ENEMY_SIGHT = 5;
const STORM_SIGHT = 5;
const REST_TURNS = 4; // safe waits in a row that mend 1 HP

const IMPASSABLE = new Set([TILE.WALL, TILE.PEAK, TILE.PINE]);

function key(x, y) {
  return `${x},${y}`;
}

/** Breadth-first path from (sx,sy) to a tile satisfying `isGoal`. `pass` decides walkability. Returns a list of steps (not including the start), or null. */
export function bfsPath(sx, sy, isGoal, pass) {
  const seen = new Set([key(sx, sy)]);
  const prev = new Map();
  const queue = [{ x: sx, y: sy }];
  let found = null;
  while (queue.length > 0) {
    const cur = queue.shift();
    if (isGoal(cur.x, cur.y)) {
      found = cur;
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      if (seen.has(key(nx, ny))) continue;
      if (!pass(nx, ny)) continue;
      seen.add(key(nx, ny));
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!found) return null;
  const path = [];
  let cur = found;
  while (!(cur.x === sx && cur.y === sy)) {
    path.unshift(cur);
    cur = prev.get(key(cur.x, cur.y));
  }
  return path;
}

export class Game {
  constructor(seedNumber) {
    this.seed = seedNumber >>> 0;
    this.quest = questForSeed(this.seed);
    this.map = generateMap(this.seed, this.quest);
    this.grid = this.map.grid;
    this.player = {
      x: this.map.player.x, y: this.map.player.y,
      hp: PLAYER_MAX_HP, maxHp: PLAYER_MAX_HP,
    };
    this.items = this.map.items;
    this.enemies = this.map.enemies;
    this.trailhead = this.map.trailhead;
    this.clueShrine = this.map.clueShrine;
    this.questTarget = this.map.questTarget;
    this.iceTiles = this.map.iceTiles;
    this.chasmTiles = this.map.chasmTiles;
    this.rng = makeRng(this.seed ^ 0x9e3779b9);
    this.turn = 0;
    this.kills = 0;
    this.clueFound = false;
    this.objectiveDone = false;
    this.passChanged = false;
    this.storm = false;
    this.gear = { crampons: false, rope: false, axe: false, torch: false };
    this.potions = 0;
    this.flares = 0;
    this.screen = 'title'; // title | play | won | dead
    this.deathCause = '';
    this.log = [
      `Seed ${this.seed} — ${this.quest.title}.`,
      'Find the clue shrine (?) at the Old Crossroads, Region 5.',
    ];
  }

  get region() {
    return regionOf(this.player.x, this.player.y);
  }

  get damage() {
    return BASE_DMG + (this.gear.axe ? 3 : 0);
  }

  /** What the player sees: whole map, but in a storm foes hide beyond sight. */
  get sight() {
    return this.storm ? STORM_SIGHT : ENEMY_SIGHT + 6;
  }

  say(text) {
    this.log.push(text);
    if (this.log.length > 6) this.log.shift();
  }

  tileAt(x, y) {
    return this.grid[y][x];
  }

  enemyAt(x, y) {
    return this.enemies.find((e) => e.x === x && e.y === y) || null;
  }

  itemAt(x, y) {
    return this.items.find((i) => i.x === x && i.y === y) || null;
  }

  /** Can the player step onto (x, y)? Returns { ok } or { ok:false, why }. */
  canEnter(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return { ok: false, why: 'the edge of the world' };
    const tile = this.tileAt(x, y);
    if (IMPASSABLE.has(tile)) return { ok: false, why: tile === TILE.PEAK ? 'a sheer peak' : tile === TILE.PINE ? 'a pine' : 'solid rock' };
    if (tile === TILE.ICE && !this.gear.crampons) return { ok: false, why: 'the ice pass — you need Crampons (C, Region 1)' };
    if (tile === TILE.CHASM && !this.gear.rope) return { ok: false, why: 'the chasm — you need Rope (R, Region 9)' };
    if (tile === TILE.CURSE_SHRINE && !this.objectiveDone) return { ok: false, why: 'the Cursed Shrine — press E beside it with a Torch' };
    if (this.enemyAt(x, y)) return { ok: false, why: 'a foe stands there — bump to attack' };
    return { ok: true };
  }

  /** For pathfinding: walkable ignoring foes and the shrine's special rule. */
  passableForPath(x, y) {
    const tile = this.tileAt(x, y);
    if (IMPASSABLE.has(tile)) return false;
    if (tile === TILE.ICE && !this.gear.crampons) return false;
    if (tile === TILE.CHASM && !this.gear.rope) return false;
    return true;
  }

  /** The one player action per turn: move, wait, or interact. */
  act(kind, dx = 0, dy = 0) {
    if (this.screen === 'title') {
      this.screen = 'play';
      this.say('You shoulder your pack and step onto the trail.');
      return;
    }
    if (this.screen !== 'play') return;
    if (kind === 'wait') {
      this.say('You catch your breath.');
    } else if (kind === 'move') {
      this.move(dx, dy);
    } else if (kind === 'interact') {
      this.interact();
    } else if (kind === 'flare') {
      this.useFlare();
    } else if (kind === 'potion') {
      this.usePotion();
    }
    if (this.screen !== 'play') return;
    this.turn++;
    this.enemiesTurn();
    if (this.screen !== 'play') return;
    // Resting mends you, but only when nothing is close: a real choice
    // between pressing on hurt and pausing where it is safe.
    if (kind === 'wait') {
      const near = this.enemies.some(
        (e) => Math.max(Math.abs(e.x - this.player.x), Math.abs(e.y - this.player.y)) <= 4,
      );
      if (!near) {
        this.restTurns = (this.restTurns || 0) + 1;
        if (this.restTurns >= REST_TURNS && this.player.hp < this.player.maxHp) {
          this.restTurns = 0;
          this.player.hp++;
          this.say('You rest a little. (+1 HP)');
        }
      } else {
        this.restTurns = 0;
      }
    } else {
      this.restTurns = 0;
    }
    // A foe closing in is a choice, not a cutscene: fight, flare, or fall back.
    const near = this.enemies.find(
      (e) => Math.max(Math.abs(e.x - this.player.x), Math.abs(e.y - this.player.y)) === 1,
    );
    if (near && !this._warned) {
      this._warned = true;
      this.say(
        `A ${near.name} blocks the trail! Bump to fight, F to flare, or fall back to a corridor.`,
      );
    } else if (!near) {
      this._warned = false;
    }
    this.checkStandingTile();
  }

  move(dx, dy) {
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    const foe = this.enemyAt(nx, ny);
    if (foe) {
      this.attack(foe);
      return;
    }
    const can = this.canEnter(nx, ny);
    if (!can.ok) {
      this.say(`Blocked: ${can.why}.`);
      return;
    }
    this.player.x = nx;
    this.player.y = ny;
    this.pickUp();
  }

  attack(foe) {
    const dmg = this.damage + randInt(this.rng, 0, 1);
    foe.hp -= dmg;
    this.say(`You hit the ${foe.name} for ${dmg}.`);
    if (foe.hp <= 0) {
      this.enemies = this.enemies.filter((e) => e !== foe);
      this.kills++;
      this.say(`The ${foe.name} falls. (${this.kills} slain)`);
      if (foe.glyph === ENEMY.BEAST) this.completeObjective();
    }
  }

  pickUp() {
    const item = this.itemAt(this.player.x, this.player.y);
    if (!item) return;
    this.items = this.items.filter((i) => i !== item);
    if (item.kind === 'potion') {
      this.potions++;
      this.say('Picked up Mountain Tea (!). Press Q to drink it (+10 HP).');
    } else if (item.kind === 'flare') {
      this.flares++;
      this.say('Picked up a Flare (F). Press F to scare wolves away.');
    } else {
      this.gear[item.kind] = true;
      this.say(`Picked up ${item.name} — ${GEAR[item.kind].blurb}.`);
    }
    // The relic is picked up by stepping on it; the clue by stepping on its shrine.
    if (this.player.x === this.questTarget.x && this.player.y === this.questTarget.y && this.quest.kind === 'relic') {
      this.completeObjective();
    }
  }

  checkStandingTile() {
    const { x, y } = this.player;
    if (!this.clueFound && x === this.clueShrine.x && y === this.clueShrine.y) {
      this.clueFound = true;
      this.say(trueClue(this.quest));
    }
    if (this.quest.kind === 'relic' && x === this.questTarget.x && y === this.questTarget.y) {
      this.completeObjective();
    }
    if (this.objectiveDone && x === this.trailhead.x && y === this.trailhead.y) {
      this.screen = 'won';
      this.say('You made it home. The mountain lets you go.');
    }
  }

  interact() {
    // Break the curse: stand beside the shrine with a torch.
    if (this.quest.kind === 'curse' && !this.objectiveDone) {
      const near = Math.abs(this.player.x - this.questTarget.x) + Math.abs(this.player.y - this.questTarget.y);
      const onIt = this.player.x === this.questTarget.x && this.player.y === this.questTarget.y;
      if (near === 1 || onIt) {
        if (!this.gear.torch) {
          this.say('The shrine is cold and dark. You need a Torch (t, Region 8).');
          return;
        }
        this.completeObjective();
        return;
      }
    }
    if (!this.clueFound) {
      this.say('Nothing to use here. The clue shrine (?) waits at the crossroads.');
    } else {
      this.say('You listen to the wind. Nothing new.');
    }
  }

  useFlare() {
    if (this.flares <= 0) {
      this.say('No flares left. (Flares hide in the pass — look for F.)');
      return;
    }
    this.flares--;
    let scared = 0;
    for (const foe of this.enemies) {
      if (foe.glyph !== ENEMY.WOLF) continue;
      const d = Math.max(Math.abs(foe.x - this.player.x), Math.abs(foe.y - this.player.y));
      if (d <= FLARE_RANGE) {
        foe.flee = 3;
        scared++;
      }
    }
    this.say(scared > 0 ? `The flare hisses red — ${scared} ${scared === 1 ? 'wolf flees' : 'wolves flee'}!` : 'The flare hisses red, but no wolf is near.');
  }

  usePotion() {
    if (this.potions <= 0) {
      this.say('No Mountain Tea left. (Look for ! in the pass.)');
      return;
    }
    if (this.player.hp >= this.player.maxHp) {
      this.say('You are already hale. Save the tea.');
      return;
    }
    this.potions--;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + POTION_HEAL);
    this.say(`You drink the tea. Warmth spreads. HP ${this.player.hp}/${this.player.maxHp}.`);
  }

  /** The quest's goal is met: the pass changes behind the player. */
  completeObjective() {
    if (this.objectiveDone) return;
    this.objectiveDone = true;
    this.say(this.quest.doneText);
    this.changeThePass();
  }

  changeThePass() {
    this.passChanged = true;
    this.storm = true;
    // Rockfall seals the ice pass west of the summit.
    for (const t of this.iceTiles) this.grid[t.y][t.x] = TILE.WALL;
    // The storm tears open a goat trail: a new corridor from the summit
    // down into Region 6, so the way home is never sealed.
    for (let y = this.questTarget.y + 1; y <= 13; y++) {
      if (this.grid[y][48] === TILE.WALL) this.grid[y][48] = TILE.FLOOR;
      else if (this.grid[y][48] === TILE.PEAK || this.grid[y][48] === TILE.PINE) this.grid[y][48] = TILE.FLOOR;
    }
    // Fresh wolves move into the changed pass.
    const spots = [{ x: 30, y: 4 }, { x: 50, y: 13 }, { x: 20, y: 13 }];
    for (const s of spots) {
      if (!this.enemyAt(s.x, s.y) && this.grid[s.y][s.x] === TILE.FLOOR) {
        this.enemies.push(makeEnemy(ENEMY.WOLF, s.x, s.y));
      }
    }
    this.say('THE PASS CHANGES! Rockfall seals the ice pass — a storm rolls in, and a goat trail opens south.');
  }

  enemiesTurn() {
    for (const foe of [...this.enemies]) {
      if (foe.flee > 0) {
        foe.flee--;
        this.stepAway(foe);
        continue;
      }
      const d = Math.max(Math.abs(foe.x - this.player.x), Math.abs(foe.y - this.player.y));
      if (d === 1) {
        // Adjacent: it attacks.
        this.player.hp -= foe.dmg;
        this.say(`The ${foe.name} hits you for ${foe.dmg}. HP ${Math.max(0, this.player.hp)}/${this.player.maxHp}.`);
        if (this.player.hp <= 0) {
          this.player.hp = 0;
          this.screen = 'dead';
          this.deathCause = `slain by ${foe.name === 'Beast of the Summit' ? 'the Beast' : `a ${foe.name}`}`;
          this.say(`You fall. ${this.deathCause}.`);
          return;
        }
        continue;
      }
      if (d <= ENEMY_SIGHT) {
        this.stepToward(foe);
        // A wolf that closes in lunges: one more attack if it lands beside you.
        const d2 = Math.max(Math.abs(foe.x - this.player.x), Math.abs(foe.y - this.player.y));
        if (foe.glyph === ENEMY.WOLF && d2 === 1 && this.rng.next() < 0.35) {
          this.player.hp -= foe.dmg;
          this.say(`The Grey Wolf lunges! HP ${Math.max(0, this.player.hp)}/${this.player.maxHp}.`);
          if (this.player.hp <= 0) {
            this.player.hp = 0;
            this.screen = 'dead';
            this.deathCause = 'slain by a Grey Wolf';
            this.say('You fall. Slain by a Grey Wolf.');
            return;
          }
        }
      } else if (this.rng.next() < 0.3) {
        // Far away: it wanders.
        this.stepRandom(foe);
      }
    }
  }

  stepToward(foe) {
    const dx = Math.sign(this.player.x - foe.x);
    const dy = Math.sign(this.player.y - foe.y);
    const options = [];
    if (Math.abs(this.player.x - foe.x) >= Math.abs(this.player.y - foe.y)) {
      options.push([dx, 0], [0, dy], [0, -dy], [-dx, 0]);
    } else {
      options.push([0, dy], [dx, 0], [-dx, 0], [0, -dy]);
    }
    for (const [sx, sy] of options) {
      if (sx === 0 && sy === 0) continue;
      const nx = foe.x + sx;
      const ny = foe.y + sy;
      if (this.foeCanEnter(foe, nx, ny)) {
        foe.x = nx;
        foe.y = ny;
        return;
      }
    }
  }

  stepAway(foe) {
    const dx = Math.sign(foe.x - this.player.x);
    const dy = Math.sign(foe.y - this.player.y);
    for (const [sx, sy] of [[dx, 0], [0, dy], [dx, dy], [-dy, dx], [dy, -dx]]) {
      if (sx === 0 && sy === 0) continue;
      const nx = foe.x + sx;
      const ny = foe.y + sy;
      if (this.foeCanEnter(foe, nx, ny)) {
        foe.x = nx;
        foe.y = ny;
        return;
      }
    }
  }

  stepRandom(foe) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const [dx, dy] = dirs[randInt(this.rng, 0, 3)];
    const nx = foe.x + dx;
    const ny = foe.y + dy;
    if (this.foeCanEnter(foe, nx, ny)) {
      foe.x = nx;
      foe.y = ny;
    }
  }

  foeCanEnter(foe, x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return false;
    const tile = this.tileAt(x, y);
    if (IMPASSABLE.has(tile)) return false;
    if (tile === TILE.ICE || tile === TILE.CHASM) return false;
    if (tile === TILE.CURSE_SHRINE || tile === TILE.RELIC) return false;
    if (x === this.player.x && y === this.player.y) return false;
    if (this.enemyAt(x, y)) return false;
    return true;
  }

  /** One-line outcome for the end screen. */
  outcomeText() {
    if (this.screen === 'won') return `QUEST COMPLETE — ${this.quest.title} — you came home.`;
    if (this.screen === 'dead') return `THE MOUNTAIN KEEPS YOU — ${this.deathCause}.`;
    return 'The climb continues.';
  }
}

export { PLAYER_GLYPH };
