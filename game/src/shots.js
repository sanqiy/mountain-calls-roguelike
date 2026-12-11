// Screenshot scenes for When the Mountain Calls (?shot=start|play|return|end).
// Each scene plays the real rules forward from a fresh game with a simple
// autopilot (breadth-first pathing through the pass, fighting what blocks
// the way, drinking tea when hurt), so every frame is what a short real
// game looks like, and the same seed always gives the same frame.

import { Game, bfsPath } from './game.js';
import { ENEMY } from './config.js';

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function adjacentFoe(game) {
  for (const foe of game.enemies) {
    if (manhattan(foe.x, foe.y, game.player.x, game.player.y) === 1) return foe;
  }
  return null;
}

function itemPos(game, kind) {
  const item = game.items.find((i) => i.kind === kind);
  return item ? { x: item.x, y: item.y } : null;
}

/**
 * What the autopilot is heading for right now.
 * { isGoal(x, y), onArrive } — onArrive is 'step' (walk onto it),
 * 'interact' (stand beside it and press E) or 'attack' (bump the foe).
 * The route is the short one a good climber takes: clue, then the gear
 * the summit actually demands (a torch for the curse, the axe, the
 * crampons for the ice pass), then the summit itself. The rope is a
 * shortcut across the chasm, not a requirement — the autopilot leaves it.
 */
function currentGoal(game) {
  if (!game.clueFound) {
    const s = game.clueShrine;
    return { isGoal: (x, y) => x === s.x && y === s.y, onArrive: 'step' };
  }
  const wanted = ['axe', 'crampons'];
  if (game.quest.kind === 'curse') wanted.unshift('torch');
  for (const kind of wanted) {
    if (!game.gear[kind]) {
      const at = itemPos(game, kind);
      if (at) return { isGoal: (x, y) => x === at.x && y === at.y, onArrive: 'step' };
    }
  }
  if (!game.objectiveDone) {
    const t = game.questTarget;
    if (game.quest.kind === 'relic') {
      return { isGoal: (x, y) => x === t.x && y === t.y, onArrive: 'step' };
    }
    if (game.quest.kind === 'curse') {
      return { isGoal: (x, y) => manhattan(x, y, t.x, t.y) === 1, onArrive: 'interact' };
    }
    const beast = game.enemies.find((e) => e.glyph === ENEMY.BEAST);
    if (beast) {
      return {
        isGoal: (x, y) => manhattan(x, y, beast.x, beast.y) === 1,
        onArrive: 'attack',
        foe: beast,
      };
    }
  }
  const h = game.trailhead;
  return { isGoal: (x, y) => x === h.x && y === h.y, onArrive: 'step' };
}

/** One autopilot turn: heal or flare first, then walk the path, fighting only what blocks it. */
function autopilotTurn(game) {
  if (game.screen !== 'play') return;
  if (game.player.hp <= 14 && game.potions > 0) {
    game.act('potion');
    return;
  }
  const foe = adjacentFoe(game);
  if (foe && foe.glyph === ENEMY.WOLF && game.player.hp <= 15 && game.flares > 0 && foe.flee === 0) {
    game.act('flare');
    return;
  }
  // Hurt and nothing close: rest where it is safe — the patient climb wins.
  const nearestFoe = Math.min(
    ...game.enemies.map((e) => Math.max(Math.abs(e.x - game.player.x), Math.abs(e.y - game.player.y))),
    99,
  );
  if (game.player.hp <= 12 && nearestFoe > 5 && game.player.hp < game.player.maxHp) {
    game.act('wait');
    return;
  }
  // A foe next to you will hit you every turn: kill it now. Standing
  // still to be nibbled is how climbers die.
  if (foe) {
    game.act('move', Math.sign(foe.x - game.player.x), Math.sign(foe.y - game.player.y));
    return;
  }
  const goal = currentGoal(game);
  if (!goal) {
    game.act('wait');
    return;
  }
  const p = game.player;
  if (goal.onArrive === 'interact' && goal.isGoal(p.x, p.y)) {
    game.act('interact');
    return;
  }
  if (goal.onArrive === 'attack' && goal.foe) {
    if (manhattan(p.x, p.y, goal.foe.x, goal.foe.y) === 1) {
      game.act('move', Math.sign(goal.foe.x - p.x), Math.sign(goal.foe.y - p.y));
      return;
    }
  }
  if (goal.isGoal(p.x, p.y)) {
    game.act('wait');
    return;
  }
  // Walk around foes where the pass allows it; fight only when one blocks the only way.
  const pass = (x, y) => game.passableForPath(x, y) && !game.enemyAt(x, y);
  let path = bfsPath(p.x, p.y, goal.isGoal, pass);
  if (!path || path.length === 0) {
    // No way around — try straight through (the step onto a foe is an attack).
    path = bfsPath(p.x, p.y, goal.isGoal, (x, y) => game.passableForPath(x, y));
  }
  if (!path || path.length === 0) {
    // Still nothing: a foe sits on the goal itself, or the goal is unreachable.
    if (foe) {
      game.act('move', Math.sign(foe.x - p.x), Math.sign(foe.y - p.y));
      return;
    }
    const blocking = game.enemies.find((e) => manhattan(e.x, e.y, p.x, p.y) <= 2);
    if (blocking) {
      game.act('move', Math.sign(blocking.x - p.x), Math.sign(blocking.y - p.y));
      return;
    }
    game.act('wait');
    return;
  }
  const step = path[0];
  game.act('move', Math.sign(step.x - p.x), Math.sign(step.y - p.y));
}

/**
 * Stage the named scene on a fresh game and return the screen to draw.
 * Seeds are fixed per scene so the frames are reproducible.
 */
export function stageShot(name, seedOverride) {
  const seeds = { start: 7, play: 8, return: 6, end: 6 };
  const seed = seedOverride ?? seeds[name] ?? 7;
  const game = new Game(seed);
  if (name === 'start') {
    return { game, screen: 'title' };
  }
  game.screen = 'play';
  game.say('You shoulder your pack and step onto the trail.');
  if (name === 'play') {
    for (let i = 0; i < 45 && game.screen === 'play'; i++) autopilotTurn(game);
    return { game, screen: 'play' };
  }
  if (name === 'return') {
    let afterObjective = -1;
    for (let i = 0; i < 700 && game.screen === 'play'; i++) {
      autopilotTurn(game);
      if (game.objectiveDone && afterObjective < 0) afterObjective = 0;
      else if (afterObjective >= 0) afterObjective++;
      if (afterObjective >= 14) break;
    }
    return { game, screen: 'play' };
  }
  // end: play to the outcome.
  for (let i = 0; i < 900 && game.screen === 'play'; i++) autopilotTurn(game);
  return { game, screen: game.screen };
}
