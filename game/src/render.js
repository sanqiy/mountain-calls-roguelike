// Rendering for When the Mountain Calls: the whole screen as one HTML
// string — the ASCII map on the left, a legible side panel on the right
// (seed, region, quest, clue, gear), the log below, and title / victory /
// death overlays. Pure text in, HTML out; no DOM needed.

import { MAP_W, MAP_H, TILE, PLAYER_GLYPH, REGION_NAMES, regionOf } from './config.js';

function esc(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// CSS class per glyph, so the map reads at a glance.
function glyphClass(ch, game, x, y) {
  if (x === game.player.x && y === game.player.y) return 'pl';
  const foe = game.enemyAt(x, y);
  if (foe) return foe.glyph === 'B' ? 'beast' : foe.glyph === 'w' ? 'wolf' : foe.glyph === 'b' ? 'bandit' : 'goat';
  const item = game.itemAt(x, y);
  if (item) return 'item';
  switch (ch) {
    case TILE.WALL: return 'wall';
    case TILE.PEAK: return 'peak';
    case TILE.PINE: return 'pine';
    case TILE.STREAM: return 'water';
    case TILE.ICE: return 'ice';
    case TILE.CHASM: return 'chasm';
    case TILE.TRAILHEAD: return 'home';
    case TILE.CLUE_SHRINE: return 'clue';
    case TILE.CURSE_SHRINE: return 'curse';
    case TILE.RELIC: return 'relic';
    default: return 'floor';
  }
}

function mapLines(game) {
  const lines = [];
  for (let y = 0; y < MAP_H; y++) {
    let html = '';
    let runClass = null;
    let runText = '';
    const flush = () => {
      if (runText !== '') {
        html += runClass ? `<span class="${runClass}">${esc(runText)}</span>` : esc(runText);
        runText = '';
      }
    };
    for (let x = 0; x < MAP_W; x++) {
      // In a storm, foes hide beyond sight — the player cannot see them.
      const foe = game.enemyAt(x, y);
      const dist = Math.max(Math.abs(x - game.player.x), Math.abs(y - game.player.y));
      const hiddenFoe = game.storm && foe && dist > game.sight;
      let ch = game.tileAt(x, y);
      if (hiddenFoe) {
        // Hidden foe: draw the floor beneath it, in floor colours.
        ch = TILE.FLOOR;
      } else if (foe) {
        ch = foe.glyph;
      } else if (game.itemAt(x, y)) {
        ch = game.itemAt(x, y).glyph;
      } else if (x === game.player.x && y === game.player.y) {
        ch = PLAYER_GLYPH;
      } else if (game.quest.kind === 'relic' && game.objectiveDone && x === game.questTarget.x && y === game.questTarget.y) {
        ch = TILE.FLOOR; // the relic is gone — carried home.
      }
      const cls = hiddenFoe ? 'floor' : glyphClass(ch, game, x, y);
      if (cls !== runClass) {
        flush();
        runClass = cls;
      }
      runText += ch;
    }
    flush();
    lines.push(html);
  }
  return lines;
}

function panelLines(game) {
  const gear = [];
  if (game.gear.crampons) gear.push('Crampons');
  if (game.gear.rope) gear.push('Rope');
  if (game.gear.axe) gear.push('Axe (+3)');
  if (game.gear.torch) gear.push('Torch');
  if (game.potions > 0) gear.push(`Tea x${game.potions}`);
  if (game.flares > 0) gear.push(`Flare x${game.flares}`);
  const lines = [
    `SEED ${game.seed}`,
    `REGION ${game.region}/9 ${REGION_NAMES[game.region]}`,
    `TURN ${game.turn}  SLAIN ${game.kills}`,
    `HP ${game.player.hp}/${game.player.maxHp}  DMG ${game.damage}`,
    '',
    `QUEST: ${game.quest.title}`,
    game.objectiveDone ? '  [DONE] Return to the Trailhead (H)' : `  ${game.quest.goal}`,
    '',
    game.clueFound
      ? `CLUE: ${game.quest.targetName} in Region 3.`
      : 'CLUE: not found — seek the ? shrine, Region 5.',
    game.clueFound ? '  Ice pass needs Crampons; chasm needs Rope.' : '',
    '',
    `GEAR: ${gear.length > 0 ? gear.join(', ') : 'none yet'}`,
    '',
    game.storm ? '!! STORM — the pass has changed !!' : 'The pass is quiet... for now.',
    game.passChanged ? 'Rockfall sealed the ice pass.' : '',
    game.passChanged ? 'A goat trail opened south of the summit.' : '',
    '',
    'LEGEND  @ you  g goat  w wolf  b bandit  B Beast',
    '  $ relic  & shrine  ? clue  H home  I ice  = chasm',
    '  C R A t gear  F flare  ! tea  Y pine  ~ stream',
  ];
  return lines;
}

function titleScreen(game) {
  const art = [
    '',
    '  ================================================================',
    '   WHEN THE MOUNTAIN CALLS',
    '   An ASCII Roguelike',
    '  ================================================================',
  ];
  const lines = [
    ...art,
    '',
    `Seed ${game.seed}  ·  Quest: ${game.quest.title}`,
    `  ${game.quest.goal}`,
    '',
    'Nine regions. One adventurer (@). One way home.',
    'Find the clue (?), gather the gear that opens the pass,',
    'settle the quest — then come back through a changed mountain.',
    '',
    'Move: Arrows / WASD / HJKL    Wait: . (period)',
    'E: use shrine    F: flare (scares wolves)    Q: drink tea',
    'Bump a foe to attack. Fight in a corridor — never in the open.',
    '',
    '>>> Press any key to shoulder your pack and climb. <<<',
    '',
    'Art: original ASCII, drawn in code. No external assets.',
    'Credit: every glyph on this screen was written for this game.',
  ];
  return lines.map((l) => `<span class="title">${esc(l)}</span>`).join('\n');
}

function endScreen(game) {
  const won = game.screen === 'won';
  const head = won ? 'Y O U   M A D E   I T   H O M E' : 'T H E   M O U N T A I N   K E E P S   Y O U';
  const lines = [
    '',
    head,
    '',
    game.outcomeText(),
    '',
    `Seed ${game.seed}  ·  Quest: ${game.quest.title}`,
    `Turns ${game.turn}  ·  Foes slain ${game.kills}  ·  Region reached ${game.region}/9`,
    `Gear carried: ${[game.gear.crampons && 'Crampons', game.gear.rope && 'Rope', game.gear.axe && 'Axe', game.gear.torch && 'Torch'].filter(Boolean).join(', ') || 'none'}`,
    game.clueFound ? 'The true clue was found at the crossroads.' : 'The true clue was never found.',
    game.passChanged ? 'The pass changed behind you — and you came through it.' : '',
    '',
    won ? 'The village lights are warm below. The relic — the curse — the Beast:' : 'Your pack stays where you fell, for the next climber.',
    won ? 'all of it is only a story now, told by the fire.' : '',
    '',
    '>>> Press R for a new mountain (a new seed). <<<',
    '',
    'Art: original ASCII, drawn in code. No external assets.',
  ];
  const cls = won ? 'won' : 'dead';
  return lines.map((l) => `<span class="${cls}">${esc(l)}</span>`).join('\n');
}

/** The full screen for `game` as HTML for the <pre>. */
export function renderScreen(game) {
  if (game.screen === 'title') return titleScreen(game);
  const map = mapLines(game);
  const panel = panelLines(game);
  const rows = Math.max(map.length, panel.length);
  const out = [];
  out.push(`<span class="head">WHEN THE MOUNTAIN CALLS — ${esc(game.quest.title.toUpperCase())}   Seed ${game.seed}   Region ${game.region}/9   Turn ${game.turn}</span>`);
  for (let i = 0; i < rows; i++) {
    const m = map[i] ?? '';
    const p = panel[i] !== undefined ? esc(panel[i]) : '';
    out.push(`${m}  <span class="panel">${p}</span>`);
  }
  out.push('');
  for (const line of game.log.slice(-4)) out.push(`<span class="log">› ${esc(line)}</span>`);
  out.push(`<span class="foot">Arrows/WASD move · . wait · E use · F flare · Q tea · R new mountain      Art: original ASCII drawn in code — no external assets.</span>`);
  if (game.screen === 'won' || game.screen === 'dead') {
    out.push('');
    out.push(endScreen(game));
  }
  return out.join('\n');
}

/** Plain-text version of the screen (for Node tests and logs). */
export function renderText(game) {
  return renderScreen(game).replace(/<[^>]+>/g, '');
}

export { regionOf };
