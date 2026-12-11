// Bootstrap for When the Mountain Calls.
// Reads ?seed= and ?shot= from the URL, builds the game, draws it into the
// <pre>, and wires the keyboard. With ?shot= the scene is staged by the
// autopilot (for screenshots); without it, the player plays.

import { Game } from './game.js';
import { renderScreen } from './render.js';
import { handleKey } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const shot = params.get('shot');
const screen = document.getElementById('screen');

function randomSeed() {
  return (Math.floor(Math.random() * 900000) + 100000) >>> 0;
}

let game;
if (shot) {
  const staged = stageShot(shot, seedParam === null ? undefined : Number(seedParam));
  game = staged.game;
  game.screen = staged.screen;
} else {
  const seed = seedParam === null ? randomSeed() : Number(seedParam);
  game = new Game(Number.isFinite(seed) ? seed : randomSeed());
}

function draw() {
  screen.innerHTML = renderScreen(game);
  document.title = `When the Mountain Calls — Seed ${game.seed}`;
}

function newGame() {
  game = new Game(randomSeed());
  draw();
}

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
    event.preventDefault();
  }
  if (handleKey(game, event.key, newGame)) draw();
});

draw();
