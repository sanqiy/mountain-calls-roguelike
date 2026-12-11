// Quests for When the Mountain Calls.
// Each seed sets exactly one quest: recover a relic, break a curse, or
// drive out a beast. The quest also names the gear that gates the summit
// pass, and the one true clue the shrine in Region 5 reveals.

import { REGION_NAMES, SUMMIT_REGION } from './config.js';

export const QUEST_KINDS = ['relic', 'curse', 'beast'];

/** The quest for a numeric seed: seed % 3, so seeds cycle relic/curse/beast. */
export function questForSeed(seedNumber) {
  const kind = QUEST_KINDS[((seedNumber % 3) + 3) % 3];
  if (kind === 'relic') {
    return {
      kind,
      title: 'Recover the Relic',
      goal: 'Find the Sunken Relic ($) in Region 3, then return to the Trailhead (H).',
      targetName: 'the Sunken Relic',
      targetGlyph: '$',
      doneText: 'You lift the Sunken Relic from the snow. It is warm as a coal.',
    };
  }
  if (kind === 'curse') {
    return {
      kind,
      title: 'Break the Curse',
      goal: 'Reach the Cursed Shrine (&) in Region 3 with a Torch (t) and press E, then return to the Trailhead (H).',
      targetName: 'the Cursed Shrine',
      targetGlyph: '&',
      doneText: 'Torchlight eats the curse. The shrine stone cracks clean in two.',
    };
  }
  return {
    kind,
    title: 'Drive Out the Beast',
    goal: 'Slay the Beast (B) in Region 3, then return to the Trailhead (H).',
    targetName: 'the Beast of the Summit',
    targetGlyph: 'B',
    doneText: 'The Beast falls. The mountain goes quiet for the first time in years.',
  };
}

/** The one true clue: always true, always names the summit region and the gear the pass demands. */
export function trueClue(quest) {
  return (
    `CLUE: ${quest.targetName} waits in Region ${SUMMIT_REGION} — ${REGION_NAMES[SUMMIT_REGION]}. ` +
    'The ice pass needs Crampons (C); the chasm needs Rope (R).'
  );
}

/** Gear every run needs, and where the map hides it. */
export const GEAR = {
  crampons: { name: 'Crampons', glyph: 'C', region: 1, blurb: 'grip the ice pass (I)' },
  rope: { name: 'Rope', glyph: 'R', region: 9, blurb: 'cross the chasm (=)' },
  axe: { name: "Climber's Axe", glyph: 'A', region: 4, blurb: '+3 damage in a fight' },
  torch: { name: 'Torch', glyph: 't', region: 8, blurb: 'needed to break the curse' },
};
