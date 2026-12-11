// Keyboard input for When the Mountain Calls: arrows, WASD and vi keys
// move; . waits; E uses a shrine; F throws a flare; Q drinks tea;
// R starts a new mountain. One keypress is one turn.

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  K: [0, -1], J: [0, 1], H: [-1, 0], L: [1, 0],
};

/**
 * Handle one key. `game` is the Game, `onNewGame` restarts with a fresh seed.
 * Returns true when the key did something.
 */
export function handleKey(game, key, onNewGame) {
  if ((key === 'r' || key === 'R') && game.screen !== 'title') {
    onNewGame();
    return true;
  }
  if (key === '.' || key === ' ') {
    game.act('wait');
    return true;
  }
  if (key === 'e' || key === 'E') {
    game.act('interact');
    return true;
  }
  if (key === 'f' || key === 'F') {
    game.act('flare');
    return true;
  }
  if (key === 'q' || key === 'Q') {
    game.act('potion');
    return true;
  }
  const move = MOVES[key];
  if (move) {
    game.act('move', move[0], move[1]);
    return true;
  }
  // Any other key on the title screen starts the climb.
  if (game.screen === 'title') {
    game.act('move', 0, 0);
    return true;
  }
  return false;
}
